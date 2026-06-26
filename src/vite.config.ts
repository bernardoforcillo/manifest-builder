import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "../cmd/main/web",
    emptyOutDir: true,
  },
  server: {
    proxy: {
      "/generate": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      "/v1": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
