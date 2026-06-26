package main

import (
	"archive/zip"
	"bytes"
	"embed"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	"image/png"
	"io"
	"io/fs"
	"net/http"
	"strings"
	"time"

	"github.com/buildwithgo/amaro"
	"github.com/buildwithgo/amaro/middlewares"
	"github.com/buildwithgo/amaro/routers"
	"golang.org/x/image/draw"
)

//go:embed web
var webAssets embed.FS

type ManifestIcon struct {
	Src     string `json:"src"`
	Sizes   string `json:"sizes"`
	Type    string `json:"type"`
	Purpose string `json:"purpose,omitempty"`
}

func main() {
	app := amaro.New(amaro.WithRouter(routers.NewTrieRouter()))
	app.Use(middlewares.Logger())
	app.StaticFS("/", staticWebFS())
	if err := app.POST("/generate", generateManifestZip); err != nil {
		panic(err)
	}

	v1 := app.Group("/v1")
	if err := v1.POST("/generate", generateManifestZip); err != nil {
		panic(err)
	}
	if err := app.Run(":8080"); err != nil {
		panic(err)
	}
}

func generateManifestZip(ctx *amaro.Context) error {
	manifest, iconImage, err := parseRequest(ctx.Request)
	if err != nil {
		return ctx.JSON(http.StatusBadRequest, map[string]string{
			"error": err.Error(),
		})
	}

	zipBytes, err := buildManifestZip(manifest, iconImage)
	if err != nil {
		return ctx.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to generate zip",
		})
	}

	ctx.SetHeader("Content-Type", "application/zip")
	ctx.SetHeader("Content-Disposition", "attachment; filename=manifest.zip")
	ctx.Status(http.StatusOK)
	_, err = ctx.Writer.Write(zipBytes)
	return err
}

func parseRequest(req *http.Request) (map[string]any, image.Image, error) {
	manifest := map[string]any{}
	contentType := req.Header.Get("Content-Type")

	if strings.Contains(contentType, "multipart/form-data") {
		if err := req.ParseMultipartForm(20 << 20); err != nil {
			return manifest, nil, fmt.Errorf("invalid multipart form")
		}

		manifestPayload := req.FormValue("manifest")
		if manifestPayload == "" {
			return manifest, nil, fmt.Errorf("manifest field is required")
		}
		if err := json.Unmarshal([]byte(manifestPayload), &manifest); err != nil {
			return manifest, nil, fmt.Errorf("invalid manifest json")
		}

		file, _, err := req.FormFile("icon")
		if err != nil {
			return manifest, nil, fmt.Errorf("icon file is required")
		}
		defer file.Close()

		iconImage, _, err := image.Decode(file)
		if err != nil {
			return manifest, nil, fmt.Errorf("unsupported image format")
		}
		return normalizeManifest(manifest), iconImage, nil
	}

	body, err := io.ReadAll(req.Body)
	if err != nil {
		return manifest, nil, fmt.Errorf("failed to read request body")
	}
	if len(bytes.TrimSpace(body)) == 0 {
		return manifest, nil, fmt.Errorf("request body is required")
	}
	if err := json.Unmarshal(body, &manifest); err != nil {
		return manifest, nil, fmt.Errorf("invalid json body")
	}

	return normalizeManifest(manifest), nil, nil
}

func normalizeManifest(manifest map[string]any) map[string]any {
	if manifest == nil {
		manifest = map[string]any{}
	}

	setDefaultString(manifest, "name", "web-app")
	setDefaultString(manifest, "start_url", "/")
	setDefaultString(manifest, "display", "standalone")
	setDefaultString(manifest, "scope", "/")
	setDefaultString(manifest, "theme_color", "#000000")
	setDefaultString(manifest, "background_color", "#ffffff")
	manifest["generatedAt"] = time.Now().UTC().Format(time.RFC3339)
	return manifest
}

func setDefaultString(manifest map[string]any, key, fallback string) {
	value, ok := manifest[key]
	if !ok {
		manifest[key] = fallback
		return
	}

	text, ok := value.(string)
	if !ok || strings.TrimSpace(text) == "" {
		manifest[key] = fallback
	}
}

func buildManifestZip(manifest map[string]any, iconImage image.Image) ([]byte, error) {
	var buffer bytes.Buffer
	zw := zip.NewWriter(&buffer)

	if iconImage != nil {
		icons, err := writeFaviconSet(zw, iconImage)
		if err != nil {
			return nil, err
		}
		mergeManifestIcons(manifest, icons)
	}

	file, err := zw.Create("manifest.json")
	if err != nil {
		return nil, err
	}

	manifestJSON, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil {
		return nil, err
	}

	if _, err := file.Write(append(manifestJSON, '\n')); err != nil {
		return nil, err
	}

	if err := zw.Close(); err != nil {
		return nil, err
	}

	return buffer.Bytes(), nil
}

func mergeManifestIcons(manifest map[string]any, generated []ManifestIcon) {
	existingRaw, hasExisting := manifest["icons"]
	if !hasExisting {
		manifest["icons"] = iconsToAnySlice(generated)
		return
	}

	existingIcons, ok := existingRaw.([]any)
	if !ok {
		manifest["icons"] = iconsToAnySlice(generated)
		return
	}

	seenSrc := map[string]struct{}{}
	for _, icon := range existingIcons {
		src := iconSrcFromAny(icon)
		if src == "" {
			continue
		}
		seenSrc[src] = struct{}{}
	}

	for _, generatedIcon := range generated {
		if _, exists := seenSrc[generatedIcon.Src]; exists {
			continue
		}
		existingIcons = append(existingIcons, manifestIconToMap(generatedIcon))
		seenSrc[generatedIcon.Src] = struct{}{}
	}

	manifest["icons"] = existingIcons
}

func iconsToAnySlice(icons []ManifestIcon) []any {
	result := make([]any, 0, len(icons))
	for _, icon := range icons {
		result = append(result, manifestIconToMap(icon))
	}
	return result
}

func manifestIconToMap(icon ManifestIcon) map[string]any {
	item := map[string]any{
		"src":   icon.Src,
		"sizes": icon.Sizes,
		"type":  icon.Type,
	}
	if icon.Purpose != "" {
		item["purpose"] = icon.Purpose
	}
	return item
}

func iconSrcFromAny(value any) string {
	icon, ok := value.(map[string]any)
	if !ok {
		return ""
	}
	src, ok := icon["src"].(string)
	if !ok {
		return ""
	}
	return strings.TrimSpace(src)
}

func writeFaviconSet(zw *zip.Writer, src image.Image) ([]ManifestIcon, error) {
	sizes := []int{16, 32, 48, 64, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512}
	icons := make([]ManifestIcon, 0, len(sizes)+1)

	icoFile, err := zw.Create("favicon.ico")
	if err != nil {
		return nil, err
	}

	icoBytes, err := encodeICO(src, 32)
	if err != nil {
		return nil, err
	}
	if _, err := icoFile.Write(icoBytes); err != nil {
		return nil, err
	}

	icons = append(icons, ManifestIcon{
		Src:     "/favicon.ico",
		Sizes:   "32x32",
		Type:    "image/x-icon",
		Purpose: "any",
	})

	for _, size := range sizes {
		dst := resizeSquare(src, size)

		name := fmt.Sprintf("icons/%dx%d.png", size, size)
		file, err := zw.Create(name)
		if err != nil {
			return nil, err
		}
		if err := png.Encode(file, dst); err != nil {
			return nil, err
		}

		icons = append(icons, ManifestIcon{
			Src:     "/" + name,
			Sizes:   fmt.Sprintf("%dx%d", size, size),
			Type:    "image/png",
			Purpose: "any",
		})
	}

	return icons, nil
}

func resizeSquare(src image.Image, size int) *image.RGBA {
	dst := image.NewRGBA(image.Rect(0, 0, size, size))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Over, nil)
	return dst
}

func encodeICO(src image.Image, size int) ([]byte, error) {
	pngBuf := bytes.Buffer{}
	if err := png.Encode(&pngBuf, resizeSquare(src, size)); err != nil {
		return nil, err
	}
	pngData := pngBuf.Bytes()

	ico := bytes.Buffer{}
	header := make([]byte, 6)
	binary.LittleEndian.PutUint16(header[0:2], 0)
	binary.LittleEndian.PutUint16(header[2:4], 1)
	binary.LittleEndian.PutUint16(header[4:6], 1)
	ico.Write(header)

	entry := make([]byte, 16)
	if size >= 256 {
		entry[0] = 0
		entry[1] = 0
	} else {
		entry[0] = byte(size)
		entry[1] = byte(size)
	}
	entry[2] = 0
	entry[3] = 0
	binary.LittleEndian.PutUint16(entry[4:6], 1)
	binary.LittleEndian.PutUint16(entry[6:8], 32)
	binary.LittleEndian.PutUint32(entry[8:12], uint32(len(pngData)))
	binary.LittleEndian.PutUint32(entry[12:16], 6+16)
	ico.Write(entry)
	ico.Write(pngData)

	return ico.Bytes(), nil
}

func staticWebFS() fs.FS {
	webFS, err := fs.Sub(webAssets, "web")
	if err != nil {
		panic(err)
	}
	return webFS
}
