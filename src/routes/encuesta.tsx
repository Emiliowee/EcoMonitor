import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Toaster, toast } from "sonner";
import {
  Leaf,
  Loader2,
  MapPin,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Camera,
  Map as MapIcon,
  X,
  Trash2,
} from "lucide-react";
import { MapPicker, type MapPickerResult } from "@/components/map-picker";
import { ColoniaCombobox } from "@/components/colonia-combobox";
import { isValidNavojoaCP, type Colonia } from "@/lib/navojoa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/encuesta")({
  component: EncuestaPage,
  head: () => ({
    meta: [
      { title: "Encuesta ciudadana — EcoMonitor" },
      {
        name: "description",
        content: "Reporta de forma anónima un tiradero en Navojoa, Sonora.",
      },
    ],
  }),
});

const RESIDUOS = [
  { id: "escombro", label: "Escombro o cascajo" },
  { id: "basura_domestica", label: "Basura doméstica (bolsas, envases)" },
  { id: "llantas", label: "Llantas usadas" },
  { id: "animales_muertos", label: "Animales muertos" },
  { id: "quema", label: "Residuos de quema (cenizas, humo)" },
] as const;

const ANTIGUEDAD = [
  { id: "menos_1_semana", label: "Menos de 1 semana" },
  { id: "1_4_semanas", label: "Entre 1 y 4 semanas" },
  { id: "1_6_meses", label: "Entre 1 y 6 meses" },
  { id: "mas_6_meses", label: "Más de 6 meses" },
] as const;

const FRECUENCIA = [
  { id: "diario", label: "Diario" },
  { id: "semanal", label: "Cada semana" },
  { id: "quincenal", label: "Cada quince días" },
  { id: "ocasional", label: "Ocasional" },
] as const;

const TAMANO = [
  { id: "pequeno", label: "Pequeño", desc: "Menos de 1 m² (una bolsa o dos)" },
  { id: "mediano", label: "Mediano", desc: "De 1 a 5 m² (varias bolsas, llantas)" },
  { id: "grande", label: "Grande", desc: "Más de 5 m² (se acumula mucho)" },
] as const;

type FormState = {
  codigo_postal: string;
  colonia: Colonia | null;
  referencia: string;
  lat: number | null;
  lng: number | null;
  tipo_residuos: string[];
  otro_activo: boolean;
  otro_residuo: string;
  tamano: string;
  antiguedad: string;
  frecuencia: string;
  plagas: "" | "si" | "no";
  plagas_detalle: string;
  cerca_puntos_criticos: "" | "si" | "no";
  nivel_urgencia: number;
};

const EMPTY: FormState = {
  codigo_postal: "",
  colonia: null,
  referencia: "",
  lat: null,
  lng: null,
  tipo_residuos: [],
  otro_activo: false,
  otro_residuo: "",
  tamano: "",
  antiguedad: "",
  frecuencia: "",
  plagas: "",
  plagas_detalle: "",
  cerca_puntos_criticos: "",
  nivel_urgencia: 0,
};

const STORAGE_KEY = "ecomonitor:draft:v2";

const schema = z.object({
  codigo_postal: z
    .string()
    .regex(/^\d{5}$/, "CP inválido")
    .refine(isValidNavojoaCP, "Ese CP no es de Navojoa"),
  colonia_nombre: z.string().min(1, "Selecciona tu colonia"),
  referencia: z.string().max(200).optional(),
  tipo_residuos: z.array(z.string()).min(1, "Selecciona al menos un tipo"),
  tipo_residuos_otro: z.string().max(200).optional(),
  antiguedad: z.enum(["menos_1_semana", "1_4_semanas", "1_6_meses", "mas_6_meses"]),
  frecuencia: z.enum(["diario", "semanal", "quincenal", "ocasional"]),
  tamano: z.enum(["pequeno", "mediano", "grande"]),
  plagas: z.enum(["si", "no"]),
  plagas_detalle: z.string().max(200).optional(),
  cerca_puntos_criticos: z.enum(["si", "no"]),
  nivel_urgencia: z.number().min(1).max(5),
});

const STEP_TITLES = ["Ubicación", "Tipo de tiradero", "Impacto y urgencia", "Evidencia y envío"];

function EncuestaPage() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState<File | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as FormState;
        setForm({ ...EMPTY, ...parsed });
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (form === EMPTY) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      /* ignore */
    }
  }, [form]);

  const setCP = (cp: string) => {
    const clean = cp.replace(/\D/g, "").slice(0, 5);
    setForm((f) => ({
      ...f,
      codigo_postal: clean,
      colonia: f.colonia && f.colonia.cp === clean ? f.colonia : null,
    }));
  };

  const onMapConfirm = (r: MapPickerResult) => {
    setForm((f) => {
      const newCP = r.suggestedCP ?? f.codigo_postal;
      // If the map suggested a colonia, always trust it. Otherwise keep the
      // current colonia only if it still matches the (possibly new) CP;
      // otherwise clear it so the combobox re-prompts the user.
      let newColonia = f.colonia;
      if (r.suggestedColonia) {
        newColonia = r.suggestedColonia;
      } else if (newColonia && newCP && newColonia.cp !== newCP) {
        newColonia = null;
      }
      return {
        ...f,
        lat: r.lat,
        lng: r.lng,
        codigo_postal: newCP,
        colonia: newColonia,
        referencia:
          r.suggestedCalle && f.referencia.trim().length === 0 ? r.suggestedCalle : f.referencia,
      };
    });
    setMapOpen(false);
    toast.success("Ubicación seleccionada en el mapa");
  };

  const toggleResiduo = (id: string) => {
    setForm((f) => ({
      ...f,
      tipo_residuos: f.tipo_residuos.includes(id)
        ? f.tipo_residuos.filter((r) => r !== id)
        : [...f.tipo_residuos, id],
    }));
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (!isValidNavojoaCP(form.codigo_postal))
        return "Ese código postal no es de Navojoa.";
      if (!form.colonia) return "Selecciona tu colonia.";
      return null;
    }
    if (s === 2) {
      if (form.tipo_residuos.length === 0 && !form.otro_activo)
        return "Selecciona al menos un tipo de residuo.";
      if (form.otro_activo && form.otro_residuo.trim().length === 0)
        return "Describe el otro tipo de residuo.";
      if (!form.tamano) return "Selecciona el tamaño del tiradero.";
      if (!form.antiguedad) return "Selecciona desde cuándo existe.";
      if (!form.frecuencia) return "Selecciona la frecuencia de acumulación.";
      return null;
    }
    if (s === 3) {
      if (!form.plagas) return "Indica si has visto plagas.";
      if (!form.cerca_puntos_criticos) return "Indica si está cerca de puntos críticos.";
      if (form.nivel_urgencia === 0) return "Asigna un nivel de urgencia.";
      return null;
    }
    return null;
  };

  const goNext = () => {
    const err = validateStep(step);
    if (err) {
      toast.error(err);
      return;
    }
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetDraft = () => {
    if (!confirm("¿Borrar el borrador guardado?")) return;
    localStorage.removeItem(STORAGE_KEY);
    setForm(EMPTY);
    setPhoto(null);
    setStep(1);
  };

  const handleSubmit = async () => {
    for (let s = 1; s <= 3; s++) {
      const err = validateStep(s);
      if (err) {
        toast.error(err);
        setStep(s);
        return;
      }
    }

    const tiposFinales = [
      ...form.tipo_residuos,
      ...(form.otro_activo && form.otro_residuo ? ["otro"] : []),
    ];

    const parsed = schema.safeParse({
      codigo_postal: form.codigo_postal,
      colonia_nombre: form.colonia?.nombre ?? "",
      referencia: form.referencia || undefined,
      tipo_residuos: tiposFinales,
      tipo_residuos_otro: form.otro_activo ? form.otro_residuo : undefined,
      antiguedad: form.antiguedad,
      frecuencia: form.frecuencia,
      tamano: form.tamano,
      plagas: form.plagas || undefined,
      plagas_detalle: form.plagas === "si" ? form.plagas_detalle : undefined,
      cerca_puntos_criticos: form.cerca_puntos_criticos || undefined,
      nivel_urgencia: form.nivel_urgencia,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisa los campos");
      return;
    }

    setSubmitting(true);
    try {
      let foto_url: string | null = null;
      if (photo) {
        const ext = photo.name.split(".").pop() ?? "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("survey-photos")
          .upload(path, photo, { contentType: photo.type });
        if (upErr) throw upErr;
        const { data } = supabase.storage.from("survey-photos").getPublicUrl(path);
        foto_url = data.publicUrl;
      }

      const { error } = await supabase.from("survey_responses").insert({
        codigo_postal: parsed.data.codigo_postal,
        colonia_nombre: parsed.data.colonia_nombre,
        referencia: parsed.data.referencia ?? null,
        tipo_residuos: parsed.data.tipo_residuos,
        tipo_residuos_otro: parsed.data.tipo_residuos_otro ?? null,
        antiguedad: parsed.data.antiguedad,
        frecuencia: parsed.data.frecuencia,
        tamano: parsed.data.tamano,
        plagas: parsed.data.plagas === "si",
        plagas_detalle: parsed.data.plagas === "si" ? form.plagas_detalle || null : null,
        cerca_puntos_criticos: parsed.data.cerca_puntos_criticos === "si",
        nivel_urgencia: parsed.data.nivel_urgencia,
        latitud: form.lat,
        longitud: form.lng,
        foto_url,
      });
      if (error) throw error;
      localStorage.removeItem(STORAGE_KEY);
      setDone(true);
    } catch (err) {
      console.error(err);
      toast.error("Hubo un error al enviar. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-soft px-4">
        <Card className="max-w-md p-8 text-center shadow-elegant">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="h-8 w-8 text-primary" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-foreground">¡Gracias!</h1>
          <p className="mt-2 text-muted-foreground">
            Tu reporte fue enviado de forma anónima. Ayudas a mapear Navojoa.
          </p>
          <Link to="/" className="mt-6 inline-block">
            <Button variant="outline">Volver al inicio</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-soft pb-28">
      <Toaster richColors position="top-center" />

      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-1 h-4 w-4" /> Inicio
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Encuesta ciudadana</span>
          </div>
          <Button variant="ghost" size="icon" onClick={resetDraft} title="Borrar borrador">
            <Trash2 className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>

        <div className="mx-auto max-w-2xl px-4 pb-3">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  n <= step ? "bg-primary" : "bg-border",
                )}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              Paso {step} de 4 · {STEP_TITLES[step - 1]}
            </span>
            <span className="text-muted-foreground">{Math.round((step / 4) * 100)}%</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6">
        {step === 1 && (
          <StepUbicacion
            form={form}
            setForm={setForm}
            setCP={setCP}
            openMap={() => setMapOpen(true)}
          />
        )}
        {step === 2 && <StepTipo form={form} setForm={setForm} toggleResiduo={toggleResiduo} />}
        {step === 3 && <StepImpacto form={form} setForm={setForm} />}
        {step === 4 && (
          <StepEvidencia form={form} setForm={setForm} photo={photo} setPhoto={setPhoto} />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={step === 1}
            className="flex-1 sm:flex-none"
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Atrás
          </Button>
          {step < 4 ? (
            <Button
              type="button"
              onClick={goNext}
              className="flex-1 bg-gradient-hero text-primary-foreground shadow-elegant hover:opacity-95 sm:flex-none sm:px-8"
            >
              Siguiente <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 bg-gradient-hero text-primary-foreground shadow-elegant hover:opacity-95 sm:flex-none sm:px-8"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enviando...
                </>
              ) : (
                <>Enviar reporte</>
              )}
            </Button>
          )}
        </div>
      </nav>

      <MapPicker
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        onConfirm={onMapConfirm}
        initial={form.lat != null && form.lng != null ? { lat: form.lat, lng: form.lng } : null}
      />
    </div>
  );
}

/* ============================  STEP 1  ============================ */

function StepUbicacion({
  form,
  setForm,
  setCP,
  openMap,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  setCP: (cp: string) => void;
  openMap: () => void;
}) {
  const cpOk = isValidNavojoaCP(form.codigo_postal);
  const cpInvalid = form.codigo_postal.length === 5 && !cpOk;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">¿Dónde está el tiradero?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Este proyecto solo recibe reportes de <strong>Navojoa, Sonora</strong>.
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <Label htmlFor="cp" className="text-base font-semibold">
          Código postal *
        </Label>
        <p className="mt-1 text-xs text-muted-foreground">
          CPs de Navojoa: zona urbana <code className="rounded bg-muted px-1">858xx</code> y
          comunidades rurales <code className="rounded bg-muted px-1">852xx</code>.
        </p>
        <div className="mt-3 flex gap-2">
          <Input
            id="cp"
            inputMode="numeric"
            pattern="[0-9]{5}"
            placeholder="85800"
            value={form.codigo_postal}
            onChange={(e) => setCP(e.target.value)}
            maxLength={5}
            className={cn(
              "flex-1 text-lg tracking-wider tabular-nums",
              cpInvalid && "border-destructive focus-visible:ring-destructive",
            )}
          />
          {cpOk && (
            <div className="flex items-center gap-1 rounded-md bg-primary/10 px-3 text-xs font-medium text-primary">
              <CheckCircle2 className="h-3.5 w-3.5" /> Navojoa
            </div>
          )}
        </div>
        {cpInvalid && (
          <p className="mt-2 text-xs text-destructive">
            Ese CP no es de Navojoa. Debe empezar por 852xx (rural) o 858xx (urbano).
          </p>
        )}

        <Label className="mt-5 block text-base font-semibold">Colonia *</Label>
        <div className="mt-2">
          <ColoniaCombobox
            cp={cpOk ? form.codigo_postal : undefined}
            value={form.colonia}
            onOpenMap={openMap}
            onChange={(c) =>
              setForm((f) => ({
                ...f,
                colonia: c,
                codigo_postal: c.cp,
              }))
            }
          />
        </div>

        <Label htmlFor="ref" className="mt-5 block text-base font-semibold">
          Referencia (opcional)
        </Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Calle principal, cruces o punto conocido cercano.
        </p>
        <Input
          id="ref"
          className="mt-2"
          placeholder="Ej: Entre Av. No Reelección y canal"
          value={form.referencia}
          onChange={(e) => setForm((f) => ({ ...f, referencia: e.target.value }))}
          maxLength={200}
        />
      </Card>

      <Card className="overflow-hidden p-0 shadow-card">
        <button
          type="button"
          onClick={openMap}
          className="flex w-full items-center justify-between gap-3 p-5 text-left transition-colors hover:bg-muted/40"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
              <MapIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">
                {form.lat != null ? "Ubicación en el mapa ✓" : "¿Prefieres marcar en el mapa?"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {form.lat != null
                  ? "Punto guardado. Toca para cambiarlo."
                  : "Toca un punto de Navojoa y rellena solo"}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>
        {form.lat != null && form.lng != null && (
          <div className="border-t border-border bg-muted/20 px-5 py-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 text-primary" />
              Punto geográfico guardado (no se muestra al público)
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, lat: null, lng: null }))}
                className="ml-auto inline-flex items-center gap-1 text-destructive hover:underline"
              >
                <X className="h-3 w-3" /> Quitar
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ============================  STEP 2  ============================ */

function StepTipo({
  form,
  setForm,
  toggleResiduo,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  toggleResiduo: (id: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">¿Qué hay en el tiradero?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Nos ayuda a clasificar los reportes para priorizar la limpieza.
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">Tipo de residuos *</Label>
        <p className="mt-1 text-xs text-muted-foreground">Selecciona todos los que aplican.</p>
        <div className="mt-4 space-y-2">
          {RESIDUOS.map((r) => {
            const active = form.tipo_residuos.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleResiduo(r.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border-2 px-4 py-3 text-left transition-all",
                  active
                    ? "border-primary bg-primary/5"
                    : "border-border bg-background hover:border-primary/40",
                )}
              >
                <Checkbox checked={active} className="pointer-events-none" />
                <span className="font-medium text-foreground">{r.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, otro_activo: !f.otro_activo }))}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg border-2 px-4 py-3 text-left transition-all",
              form.otro_activo
                ? "border-primary bg-primary/5"
                : "border-border bg-background hover:border-primary/40",
            )}
          >
            <Checkbox checked={form.otro_activo} className="pointer-events-none" />
            <span className="font-medium text-foreground">Otro</span>
          </button>
          {form.otro_activo && (
            <Input
              placeholder="Describe qué tipo de residuo..."
              value={form.otro_residuo}
              onChange={(e) => setForm((f) => ({ ...f, otro_residuo: e.target.value }))}
              maxLength={200}
              className="mt-1"
            />
          )}
        </div>
      </Card>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">Tamaño aproximado *</Label>
        <RadioGroup
          className="mt-3 space-y-2"
          value={form.tamano}
          onValueChange={(v) => setForm((f) => ({ ...f, tamano: v }))}
        >
          {TAMANO.map((t) => (
            <label
              key={t.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border-2 px-4 py-3 transition-all",
                form.tamano === t.id
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40",
              )}
            >
              <RadioGroupItem value={t.id} className="mt-0.5" />
              <div>
                <p className="font-medium text-foreground">{t.label}</p>
                <p className="text-xs text-muted-foreground">{t.desc}</p>
              </div>
            </label>
          ))}
        </RadioGroup>
      </Card>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">¿Desde cuándo existe? *</Label>
        <RadioGroup
          className="mt-3 grid grid-cols-2 gap-2"
          value={form.antiguedad}
          onValueChange={(v) => setForm((f) => ({ ...f, antiguedad: v }))}
        >
          {ANTIGUEDAD.map((a) => (
            <label
              key={a.id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-3 text-sm transition-all",
                form.antiguedad === a.id
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40",
              )}
            >
              <RadioGroupItem value={a.id} />
              <span className="font-medium text-foreground">{a.label}</span>
            </label>
          ))}
        </RadioGroup>
      </Card>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">¿Con qué frecuencia se acumula? *</Label>
        <RadioGroup
          className="mt-3 grid grid-cols-2 gap-2"
          value={form.frecuencia}
          onValueChange={(v) => setForm((f) => ({ ...f, frecuencia: v }))}
        >
          {FRECUENCIA.map((fq) => (
            <label
              key={fq.id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-3 text-sm transition-all",
                form.frecuencia === fq.id
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40",
              )}
            >
              <RadioGroupItem value={fq.id} />
              <span className="font-medium text-foreground">{fq.label}</span>
            </label>
          ))}
        </RadioGroup>
      </Card>
    </div>
  );
}

/* ============================  STEP 3  ============================ */

function StepImpacto({
  form,
  setForm,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Impacto del tiradero</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Estas preguntas nos ayudan a priorizar.
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">¿Has visto plagas o animales? *</Label>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["no", "si"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((f) => ({ ...f, plagas: v }))}
              className={cn(
                "rounded-lg border-2 py-3 font-semibold transition-all",
                form.plagas === v
                  ? "border-primary bg-primary text-primary-foreground shadow-elegant"
                  : "border-border bg-background text-foreground hover:border-primary/40",
              )}
            >
              {v === "si" ? "Sí" : "No"}
            </button>
          ))}
        </div>
        {form.plagas === "si" && (
          <Textarea
            className="mt-3"
            placeholder="¿Cuáles? (ratas, perros, moscas, zancudos...)"
            value={form.plagas_detalle}
            onChange={(e) => setForm((f) => ({ ...f, plagas_detalle: e.target.value }))}
            maxLength={200}
          />
        )}
      </Card>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">
          ¿Está cerca de una escuela, río o canal? *
        </Label>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["no", "si"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((f) => ({ ...f, cerca_puntos_criticos: v }))}
              className={cn(
                "rounded-lg border-2 py-3 font-semibold transition-all",
                form.cerca_puntos_criticos === v
                  ? "border-primary bg-primary text-primary-foreground shadow-elegant"
                  : "border-border bg-background text-foreground hover:border-primary/40",
              )}
            >
              {v === "si" ? "Sí" : "No"}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">¿Qué tan urgente es? *</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          1 = no molesta mucho · 5 = peligro grave para la salud
        </p>
        <div className="mt-4 flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setForm((f) => ({ ...f, nivel_urgencia: n }))}
              className={cn(
                "flex h-14 flex-1 flex-col items-center justify-center rounded-lg border-2 text-lg font-bold transition-all",
                form.nivel_urgencia === n
                  ? "border-primary bg-primary text-primary-foreground shadow-elegant"
                  : "border-border bg-background text-foreground hover:border-primary/40",
              )}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
          <span>Bajo</span>
          <span>Muy alto</span>
        </div>
      </Card>
    </div>
  );
}

/* ============================  STEP 4  ============================ */

function StepEvidencia({
  form,
  photo,
  setPhoto,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  photo: File | null;
  setPhoto: (f: File | null) => void;
}) {
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Evidencia y envío</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Una foto verifica el reporte. Es opcional pero recomendada.
        </p>
      </div>

      <Card className="p-5 shadow-card">
        <Label className="text-base font-semibold">Foto (opcional)</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Toma la foto o elige una del carrete. No se sube ninguna otra información.
        </p>
        {!photo ? (
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border py-10 transition-colors hover:border-primary/50 hover:bg-muted/30">
            <Camera className="h-8 w-8 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Tomar o subir foto</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
          </label>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="relative overflow-hidden rounded-xl border border-border">
              <img src={photoUrl ?? ""} alt="Evidencia" className="w-full object-cover" />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute right-2 top-2 h-8 w-8"
                onClick={() => setPhoto(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{photo.name}</p>
          </div>
        )}
      </Card>

      <Card className="p-5 shadow-card">
        <h2 className="text-base font-semibold">Resumen</h2>
        <div className="mt-3 space-y-2 text-sm">
          <SummaryRow label="Colonia">
            {form.colonia?.nombre}{" "}
            <span className="text-muted-foreground">· CP {form.codigo_postal}</span>
          </SummaryRow>
          {form.referencia && <SummaryRow label="Referencia">{form.referencia}</SummaryRow>}
          {form.lat != null && <SummaryRow label="Mapa">Ubicación geográfica guardada</SummaryRow>}
          <SummaryRow label="Residuos">
            <div className="flex flex-wrap gap-1">
              {form.tipo_residuos.map((id) => {
                const r = RESIDUOS.find((x) => x.id === id);
                return (
                  <Badge key={id} variant="secondary" className="font-normal">
                    {r?.label ?? id}
                  </Badge>
                );
              })}
              {form.otro_activo && form.otro_residuo && (
                <Badge variant="secondary" className="font-normal">
                  Otro: {form.otro_residuo}
                </Badge>
              )}
            </div>
          </SummaryRow>
          <SummaryRow label="Tamaño">{TAMANO.find((t) => t.id === form.tamano)?.label}</SummaryRow>
          <SummaryRow label="Antigüedad">
            {ANTIGUEDAD.find((a) => a.id === form.antiguedad)?.label}
          </SummaryRow>
          <SummaryRow label="Frecuencia">
            {FRECUENCIA.find((f) => f.id === form.frecuencia)?.label}
          </SummaryRow>
          <SummaryRow label="Plagas">{form.plagas === "si" ? "Sí" : "No"}</SummaryRow>
          <SummaryRow label="Cerca de punto crítico">
            {form.cerca_puntos_criticos === "si" ? "Sí" : "No"}
          </SummaryRow>
          <SummaryRow label="Urgencia">
            <Badge variant={form.nivel_urgencia >= 4 ? "destructive" : "default"}>
              {form.nivel_urgencia}/5
            </Badge>
          </SummaryRow>
        </div>
      </Card>

      <Card className="border-l-4 border-l-primary p-4 shadow-card">
        <p className="text-xs text-muted-foreground">
          Al enviar aceptas que los datos se usen <strong>anónimamente</strong> con fines
          académicos. No guardamos tu nombre, correo ni identidad.
        </p>
      </Card>
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-1">
      <p className="w-32 shrink-0 text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="flex-1 text-foreground">{children}</div>
    </div>
  );
}
