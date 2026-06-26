import { FormEvent, useMemo, useState } from "react";
import {
  Button,
  Checkbox,
  FileTrigger,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  TextArea,
  TextField,
} from "react-aria-components";
import { Toaster, toast } from "sonner";

type DisplayMode = "fullscreen" | "standalone" | "minimal-ui" | "browser";
type OrientationMode =
  | "any"
  | "natural"
  | "landscape"
  | "portrait"
  | "portrait-primary"
  | "portrait-secondary"
  | "landscape-primary"
  | "landscape-secondary";
type DirectionMode = "auto" | "ltr" | "rtl";
type HandleLinksMode = "auto" | "preferred" | "not-preferred";

interface ManifestForm {
  name: string;
  short_name: string;
  description: string;
  id: string;
  lang: string;
  dir: DirectionMode;
  start_url: string;
  scope: string;
  display: DisplayMode;
  orientation: OrientationMode;
  theme_color: string;
  background_color: string;
  categories: string;
  iarc_rating_id: string;
  prefer_related_applications: boolean;
  handle_links: HandleLinksMode;
  display_override: string;
  advanced_members_json: string;
}

interface Template {
  key: string;
  name: string;
  subtitle: string;
  theme_color: string;
  background_color: string;
  display: DisplayMode;
  categories: string;
}

interface Option<T extends string> {
  value: T;
  label: string;
}

const templates: Template[] = [
  {
    key: "dashboard",
    name: "Dashboard App",
    subtitle: "Analytics, admin, workspace",
    theme_color: "#0f172a",
    background_color: "#f8fafc",
    display: "standalone",
    categories: "business,productivity",
  },
  {
    key: "media",
    name: "Media App",
    subtitle: "News, blog, content",
    theme_color: "#0c4a6e",
    background_color: "#ecfeff",
    display: "minimal-ui",
    categories: "news,entertainment",
  },
  {
    key: "commerce",
    name: "Commerce App",
    subtitle: "Shop, catalog, checkout",
    theme_color: "#7c2d12",
    background_color: "#fff7ed",
    display: "standalone",
    categories: "shopping,lifestyle",
  },
];

const displayOptions: Option<DisplayMode>[] = [
  { value: "fullscreen", label: "fullscreen" },
  { value: "standalone", label: "standalone" },
  { value: "minimal-ui", label: "minimal-ui" },
  { value: "browser", label: "browser" },
];

const orientationOptions: Option<OrientationMode>[] = [
  { value: "any", label: "any" },
  { value: "natural", label: "natural" },
  { value: "portrait", label: "portrait" },
  { value: "landscape", label: "landscape" },
  { value: "portrait-primary", label: "portrait-primary" },
  { value: "portrait-secondary", label: "portrait-secondary" },
  { value: "landscape-primary", label: "landscape-primary" },
  { value: "landscape-secondary", label: "landscape-secondary" },
];

const handleLinksOptions: Option<HandleLinksMode>[] = [
  { value: "auto", label: "auto" },
  { value: "preferred", label: "preferred" },
  { value: "not-preferred", label: "not-preferred" },
];

const dirOptions: Option<DirectionMode>[] = [
  { value: "auto", label: "auto" },
  { value: "ltr", label: "ltr" },
  { value: "rtl", label: "rtl" },
];

const defaultManifest: ManifestForm = {
  name: "My Web App",
  short_name: "MyApp",
  description: "A progressive web application",
  id: "/",
  lang: "en",
  dir: "auto",
  start_url: "/",
  scope: "/",
  display: "standalone",
  orientation: "any",
  theme_color: "#0f172a",
  background_color: "#ffffff",
  categories: "productivity,utilities",
  iarc_rating_id: "",
  prefer_related_applications: false,
  handle_links: "auto",
  display_override: "window-controls-overlay,standalone",
  advanced_members_json:
    '{"shortcuts":[{"name":"Home","url":"/"}],"launch_handler":{"client_mode":["focus-existing","auto"]}}',
};

function splitCsv(value: string): string[] {
  return value.split(",").flatMap((entry) => {
    const trimmed = entry.trim();
    return trimmed ? [trimmed] : [];
  });
}

function parseAdvancedObject(value: string): Record<string, unknown> | undefined {
  if (!value.trim()) {
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Advanced JSON is not valid");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Advanced JSON must be an object");
  }

  return parsed as Record<string, unknown>;
}

function setOptionalString(
  manifest: Record<string, unknown>,
  key: string,
  value: string,
): void {
  const trimmed = value.trim();
  if (trimmed) {
    manifest[key] = trimmed;
  }
}

const steps = [
  {
    label: "Template",
    title: "Start from a design direction",
    description: "Pick a preset style that best matches your product category.",
  },
  {
    label: "Essentials",
    title: "Define app identity",
    description: "Set core metadata used by install prompts and app launchers.",
  },
  {
    label: "Experience",
    title: "Shape installation behavior",
    description: "Configure display, orientation, colors, and user flow details.",
  },
  {
    label: "Publish",
    title: "Generate production package",
    description: "Add icon source and finalize advanced members before download.",
  },
] as const;

function TextInputField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <TextField className={props.className} isRequired={props.required}>
      <Label className="text-sm text-slate-300">{props.label}</Label>
      <Input
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder}
        className="mt-1 w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 outline-none ring-cyan-300 transition focus:ring-2"
      />
    </TextField>
  );
}

function TextAreaField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  className?: string;
}) {
  return (
    <TextField className={props.className}>
      <Label className="text-sm text-slate-300">{props.label}</Label>
      <TextArea
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        rows={props.rows ?? 3}
        className="mt-1 w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 outline-none ring-cyan-300 transition focus:ring-2"
      />
    </TextField>
  );
}

function SelectField<T extends string>(props: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <AriaSelect
      selectedKey={props.value}
      onSelectionChange={(key) => props.onChange(String(key) as T)}
      className={props.className}
    >
      <Label className="text-sm text-slate-300">{props.label}</Label>
      <Button className="mt-1 flex w-full items-center justify-between rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-left text-slate-100 outline-none ring-cyan-300 transition focus:ring-2">
        <SelectValue />
        <span aria-hidden="true" className="text-slate-400">
          ▾
        </span>
      </Button>
      <Popover className="w-(--trigger-width) rounded-md border border-slate-700 bg-slate-900 shadow-xl">
        <ListBox className="max-h-64 overflow-auto p-1 outline-none">
          {props.options.map((option) => (
            <ListBoxItem
              id={option.value}
              key={option.value}
              className="cursor-pointer rounded px-3 py-2 text-sm text-slate-200 outline-none data-[focused]:bg-cyan-500/20"
            >
              {option.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

export default function App() {
  const [form, setForm] = useState<ManifestForm>(defaultManifest);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("dashboard");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);

  const handleFieldChange = <K extends keyof ManifestForm>(
    field: K,
    value: ManifestForm[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const applyTemplate = (template: Template) => {
    setSelectedTemplate(template.key);
    setForm((prev) => ({
      ...prev,
      theme_color: template.theme_color,
      background_color: template.background_color,
      display: template.display,
      categories: template.categories,
    }));
  };

  const buildManifestPayload = (): Record<string, unknown> => {
    const manifest: Record<string, unknown> = {
      name: form.name.trim() || "web-app",
      short_name: form.short_name.trim(),
      description: form.description.trim(),
      id: form.id.trim(),
      lang: form.lang.trim(),
      dir: form.dir,
      start_url: form.start_url.trim() || "/",
      scope: form.scope.trim() || "/",
      display: form.display,
      orientation: form.orientation,
      theme_color: form.theme_color,
      background_color: form.background_color,
      prefer_related_applications: form.prefer_related_applications,
      handle_links: form.handle_links,
    };

    const categories = splitCsv(form.categories);
    if (categories.length > 0) {
      manifest.categories = categories;
    }

    const displayOverride = splitCsv(form.display_override);
    if (displayOverride.length > 0) {
      manifest.display_override = displayOverride;
    }

    setOptionalString(manifest, "iarc_rating_id", form.iarc_rating_id);

    const advancedMembers = parseAdvancedObject(form.advanced_members_json);
    if (advancedMembers) {
      for (const [key, value] of Object.entries(advancedMembers)) {
        if (manifest[key] === undefined) {
          manifest[key] = value;
        }
      }
    }

    return manifest;
  };

  const advancedError = useMemo(() => {
    try {
      parseAdvancedObject(form.advanced_members_json);
      return "";
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid JSON in advanced members";
    }
  }, [form.advanced_members_json]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!iconFile) {
      toast.error("Upload an icon first");
      setStep(3);
      return;
    }

    let manifest: Record<string, unknown>;
    try {
      manifest = buildManifestPayload();
    } catch (error) {
      const text = error instanceof Error ? error.message : "Invalid manifest payload";
      toast.error(text);
      setStep(3);
      return;
    }

    setLoading(true);
    const toastId = toast.loading("Generating ZIP with manifest and icons...");

    try {
      const body = new FormData();
      body.append("manifest", JSON.stringify(manifest));
      body.append("icon", iconFile);

      const response = await fetch("/generate", {
        method: "POST",
        body,
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(`Request failed with status ${response.status}: ${details}`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "manifest.zip";
      anchor.click();
      URL.revokeObjectURL(url);

      toast.success("Downloaded manifest.zip with generated favicons", {
        id: toastId,
      });
    } catch (error) {
      const text = error instanceof Error ? error.message : "Unknown error";
      toast.error(text, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const currentStep = steps[step];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-linear-to-br from-orange-50 via-amber-50 to-cyan-50 px-4 py-10 sm:px-6 lg:px-8">
      <Toaster position="top-center" richColors closeButton />
      <div className="pointer-events-none absolute -left-16 top-8 h-80 w-80 animate-pulse rounded-full bg-amber-300/30 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-24 h-[30rem] w-[30rem] animate-pulse rounded-full bg-cyan-300/25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-emerald-300/20 blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <section className="mb-8 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-[2rem] border border-amber-200/80 bg-white/80 p-8 shadow-[0_20px_80px_rgba(146,64,14,0.15)] backdrop-blur-lg">
            <p className="mb-3 inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-4 py-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-800">
              Manifest Atelier
            </p>
            <h1 className="mb-3 text-4xl font-black leading-tight text-slate-900 sm:text-5xl">
              Progetta un Manifest PWA che sembra prodotto, non bozza
            </h1>
            <p className="max-w-2xl text-slate-700">
              Un canvas guidato, con struttura editoriale e controlli accessibili, per portare il tuo manifest da setup tecnico a esperienza curata.
            </p>
          </div>

          <div className="rounded-[2rem] border border-cyan-200/70 bg-white/75 p-6 shadow-[0_20px_70px_rgba(8,145,178,0.18)] backdrop-blur-lg">
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-cyan-800">Output Promise</h2>
            <div className="mt-4 grid gap-3 text-sm">
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                Setup rapido con preset intelligenti
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                Flusso lineare e orientato al risultato
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-700">
                ZIP pronto per deploy PWA
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-200 bg-white/85 p-4 shadow-[0_28px_80px_rgba(15,23,42,0.12)] backdrop-blur-lg sm:p-6">
          <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
            <div className="grid gap-2 md:grid-cols-4">
              {steps.map((item, index) => {
                const active = step === index;
                return (
                  <Button
                    key={item.label}
                    type="button"
                    onPress={() => setStep(index)}
                    className={`rounded-xl border px-3 py-3 text-left transition ${
                      active
                        ? "border-cyan-300 bg-cyan-50"
                        : "border-slate-200 bg-white hover:border-cyan-300"
                    }`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Step {index + 1}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{item.label}</p>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <aside className="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-900 to-slate-800 p-5 text-slate-100 shadow-[0_14px_40px_rgba(15,23,42,0.4)]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-300">Current Step</p>
              <h2 className="mt-2 text-xl font-bold">{currentStep.title}</h2>
              <p className="mt-3 text-sm text-slate-300">{currentStep.description}</p>
              <div className="mt-6 rounded-xl border border-slate-700 bg-slate-900/50 p-3 text-xs text-slate-300">
                Suggerimento: completa questo step prima di avanzare per evitare errori di validazione nel publish.
              </div>
            </aside>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_35px_rgba(15,23,42,0.08)] sm:p-6">
          <form onSubmit={onSubmit} className="space-y-6">
            <header className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{currentStep.label}</p>
              <h3 className="mt-1 text-2xl font-bold text-slate-900">{currentStep.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{currentStep.description}</p>
            </header>

            {advancedError && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                {advancedError}
              </div>
            )}

            {step === 0 && (
              <section className="space-y-4">
                <h3 className="text-xl font-semibold text-slate-900">Choose a template</h3>
                <p className="text-sm text-slate-600">
                  Start from a preset and customize only what you need.
                </p>

                <div className="grid gap-3 sm:grid-cols-3">
                  {templates.map((template) => (
                    <Button
                      key={template.key}
                      type="button"
                      onPress={() => applyTemplate(template)}
                      className={`rounded-xl border p-4 text-left transition ${
                        selectedTemplate === template.key
                          ? "border-cyan-300 bg-cyan-50"
                          : "border-slate-200 bg-white hover:border-cyan-300"
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{template.name}</p>
                      <p className="mt-1 text-xs text-slate-600">{template.subtitle}</p>
                    </Button>
                  ))}
                </div>
              </section>
            )}

            {step === 1 && (
              <section className="space-y-4">
                <h3 className="text-xl font-semibold text-slate-900">Essentials</h3>
                <p className="text-sm text-slate-600">Only the fields required for a solid baseline manifest.</p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInputField
                    label="Name *"
                    required
                    value={form.name}
                    onChange={(value) => handleFieldChange("name", value)}
                  />

                  <TextInputField
                    label="Short name"
                    value={form.short_name}
                    onChange={(value) => handleFieldChange("short_name", value)}
                  />

                  <TextAreaField
                    className="sm:col-span-2"
                    label="Description"
                    value={form.description}
                    onChange={(value) => handleFieldChange("description", value)}
                    rows={2}
                  />

                  <TextInputField
                    label="Start URL"
                    value={form.start_url}
                    onChange={(value) => handleFieldChange("start_url", value)}
                  />

                  <TextInputField
                    label="Scope"
                    value={form.scope}
                    onChange={(value) => handleFieldChange("scope", value)}
                  />

                  <TextInputField
                    label="App ID"
                    value={form.id}
                    onChange={(value) => handleFieldChange("id", value)}
                  />

                  <TextInputField
                    label="Language"
                    value={form.lang}
                    placeholder="en"
                    onChange={(value) => handleFieldChange("lang", value)}
                  />
                </div>
              </section>
            )}

            {step === 2 && (
              <section className="space-y-4">
                <h3 className="text-xl font-semibold text-slate-900">Experience</h3>
                <p className="text-sm text-slate-600">Define install behavior and visual style.</p>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <SelectField
                    label="Display"
                    value={form.display}
                    options={displayOptions}
                    onChange={(value) => handleFieldChange("display", value)}
                  />

                  <SelectField
                    label="Orientation"
                    value={form.orientation}
                    options={orientationOptions}
                    onChange={(value) => handleFieldChange("orientation", value)}
                  />

                  <SelectField
                    label="Handle links"
                    value={form.handle_links}
                    options={handleLinksOptions}
                    onChange={(value) => handleFieldChange("handle_links", value)}
                  />

                  <TextField>
                    <Label className="text-sm text-slate-300">Theme color</Label>
                    <Input
                      type="color"
                      value={form.theme_color}
                      onChange={(event) => handleFieldChange("theme_color", event.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-slate-600 bg-slate-900"
                    />
                  </TextField>

                  <TextField>
                    <Label className="text-sm text-slate-300">Background color</Label>
                    <Input
                      type="color"
                      value={form.background_color}
                      onChange={(event) => handleFieldChange("background_color", event.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-slate-600 bg-slate-900"
                    />
                  </TextField>

                  <SelectField
                    label="Dir"
                    value={form.dir}
                    options={dirOptions}
                    onChange={(value) => handleFieldChange("dir", value)}
                  />

                  <TextInputField
                    className="sm:col-span-2"
                    label="Categories (csv)"
                    value={form.categories}
                    onChange={(value) => handleFieldChange("categories", value)}
                  />

                  <TextInputField
                    className="sm:col-span-2"
                    label="Display override (csv)"
                    placeholder="window-controls-overlay,standalone"
                    value={form.display_override}
                    onChange={(value) => handleFieldChange("display_override", value)}
                  />
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="space-y-4">
                <h3 className="text-xl font-semibold text-slate-900">Publish</h3>
                <p className="text-sm text-slate-600">
                  Upload icon and optionally add advanced spec members as JSON object.
                </p>

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-700">
                  <p>Upload icon image (PNG/JPG/GIF)</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <FileTrigger
                      acceptedFileTypes={["image/png", "image/jpeg", "image/jpg", "image/gif"]}
                      onSelect={(files) => setIconFile(files?.[0] ?? null)}
                    >
                      <Button className="rounded-md border border-cyan-300 bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-100">
                        Choose file
                      </Button>
                    </FileTrigger>
                    <span className="text-xs text-slate-500">
                      {iconFile ? iconFile.name : "No file selected"}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInputField
                    label="IARC rating id"
                    value={form.iarc_rating_id}
                    onChange={(value) => handleFieldChange("iarc_rating_id", value)}
                  />

                  <Checkbox
                    isSelected={form.prefer_related_applications}
                    onChange={(value) => handleFieldChange("prefer_related_applications", value)}
                    className="mt-6 flex cursor-pointer items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
                  >
                    {({ isSelected }) => (
                      <>
                        <div
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            isSelected
                              ? "border-cyan-400 bg-cyan-500 text-white"
                              : "border-slate-400"
                          }`}
                        >
                          {isSelected ? "✓" : ""}
                        </div>
                        Prefer related applications
                      </>
                    )}
                  </Checkbox>
                </div>

                <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                    Advanced members (JSON object)
                  </summary>
                  <TextAreaField
                    className="mt-3"
                    label="Advanced JSON"
                    value={form.advanced_members_json}
                    onChange={(value) => handleFieldChange("advanced_members_json", value)}
                    rows={8}
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Add any App Manifest member not shown in the wizard. Existing base fields are preserved.
                  </p>
                </details>
              </section>
            )}

            <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-2">
                <Button
                  type="button"
                  isDisabled={step === 0}
                  onPress={() => setStep((prev) => Math.max(0, prev - 1))}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Back
                </Button>

                {step < steps.length - 1 && (
                  <Button
                    type="button"
                    onPress={() => setStep((prev) => Math.min(steps.length - 1, prev + 1))}
                    className="rounded-md border border-cyan-300 bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-100"
                  >
                    Continue
                  </Button>
                )}
              </div>

              <Button
                type="submit"
                isDisabled={loading}
                className="rounded-xl bg-linear-to-r from-amber-400 via-orange-400 to-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-lg shadow-orange-900/30 transition hover:from-amber-300 hover:to-cyan-300 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500"
              >
                {loading ? "Generating..." : "Generate and Download ZIP"}
              </Button>
            </div>
          </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
