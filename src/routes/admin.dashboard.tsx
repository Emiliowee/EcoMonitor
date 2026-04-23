import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Toaster, toast } from "sonner";
import {
  Leaf,
  Loader2,
  LogOut,
  Download,
  AlertTriangle,
  MapPin,
  Trash2,
  ImageIcon,
  Search,
  TrendingUp,
} from "lucide-react";

export const Route = createFileRoute("/admin/dashboard")({
  component: AdminDashboard,
  head: () => ({ meta: [{ title: "Panel admin — EcoMonitor" }] }),
});

type Response = {
  id: string;
  codigo_postal: string;
  colonia_nombre: string;
  referencia: string | null;
  tipo_residuos: string[];
  tipo_residuos_otro: string | null;
  antiguedad: string;
  frecuencia: string;
  tamano: string;
  plagas: boolean;
  plagas_detalle: string | null;
  cerca_puntos_criticos: boolean;
  nivel_urgencia: number;
  latitud: number | null;
  longitud: number | null;
  foto_url: string | null;
  created_at: string;
};

const RESIDUO_LABELS: Record<string, string> = {
  escombro: "Escombro",
  basura_domestica: "Basura doméstica",
  llantas: "Llantas",
  animales_muertos: "Animales muertos",
  quema: "Quema",
  otro: "Otro",
};

const ANTIG_LABELS: Record<string, string> = {
  menos_1_semana: "< 1 semana",
  "1_4_semanas": "1-4 semanas",
  "1_6_meses": "1-6 meses",
  mas_6_meses: "> 6 meses",
};

const FREC_LABELS: Record<string, string> = {
  diario: "Diario",
  semanal: "Semanal",
  quincenal: "Quincenal",
  ocasional: "Ocasional",
};

const TAMANO_LABELS: Record<string, string> = {
  pequeno: "Pequeño",
  mediano: "Mediano",
  grande: "Grande",
};

function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [responses, setResponses] = useState<Response[]>([]);
  const [userEmail, setUserEmail] = useState<string>("");
  const [query, setQuery] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        navigate({ to: "/admin" });
        return;
      }
      setUserEmail(sess.session.user.email ?? "");

      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", sess.session.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!roleRow) {
        setAuthorized(false);
        setLoading(false);
        return;
      }
      setAuthorized(true);

      const { data, error } = await supabase
        .from("survey_responses")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) toast.error(error.message);
      else setResponses((data as Response[]) ?? []);
      setLoading(false);
    })();
  }, [navigate]);

  const logout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar esta respuesta?")) return;
    const { error } = await supabase.from("survey_responses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setResponses((r) => r.filter((x) => x.id !== id));
    toast.success("Eliminada");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return responses.filter((r) => {
      if (urgencyFilter != null && r.nivel_urgencia !== urgencyFilter) return false;
      if (!q) return true;
      return (
        r.colonia_nombre.toLowerCase().includes(q) ||
        r.codigo_postal.includes(q) ||
        (r.referencia ?? "").toLowerCase().includes(q)
      );
    });
  }, [responses, query, urgencyFilter]);

  const stats = useMemo(
    () => ({
      total: responses.length,
      urgentes: responses.filter((r) => r.nivel_urgencia >= 4).length,
      conPlagas: responses.filter((r) => r.plagas).length,
      cercaCriticos: responses.filter((r) => r.cerca_puntos_criticos).length,
    }),
    [responses],
  );

  const topColonias = useMemo(() => {
    const map = new Map<string, { count: number; urgProm: number; cp: string }>();
    for (const r of responses) {
      const k = r.colonia_nombre;
      const cur = map.get(k) ?? { count: 0, urgProm: 0, cp: r.codigo_postal };
      cur.count += 1;
      cur.urgProm += r.nivel_urgencia;
      map.set(k, cur);
    }
    return Array.from(map.entries())
      .map(([nombre, v]) => ({
        nombre,
        cp: v.cp,
        count: v.count,
        urgProm: v.count ? v.urgProm / v.count : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [responses]);

  const tipoDist = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of responses) {
      for (const t of r.tipo_residuos) {
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([id, count]) => ({ id, label: RESIDUO_LABELS[id] ?? id, count }))
      .sort((a, b) => b.count - a.count);
  }, [responses]);

  const exportCSV = () => {
    const headers = [
      "fecha",
      "codigo_postal",
      "colonia",
      "referencia",
      "tipo_residuos",
      "otro_residuo",
      "antiguedad",
      "frecuencia",
      "tamano",
      "plagas",
      "plagas_detalle",
      "cerca_puntos_criticos",
      "urgencia",
      "lat",
      "lng",
      "foto_url",
    ];
    const escape = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filtered.map((r) =>
      [
        r.created_at,
        r.codigo_postal,
        r.colonia_nombre,
        r.referencia ?? "",
        r.tipo_residuos.map((t) => RESIDUO_LABELS[t] ?? t).join("; "),
        r.tipo_residuos_otro ?? "",
        ANTIG_LABELS[r.antiguedad] ?? r.antiguedad,
        FREC_LABELS[r.frecuencia] ?? r.frecuencia,
        TAMANO_LABELS[r.tamano] ?? r.tamano,
        r.plagas ? "Sí" : "No",
        r.plagas_detalle ?? "",
        r.cerca_puntos_criticos ? "Sí" : "No",
        r.nivel_urgencia,
        r.latitud ?? "",
        r.longitud ?? "",
        r.foto_url ?? "",
      ]
        .map(escape)
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ecomonitor-respuestas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-soft">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-soft px-4">
        <Card className="max-w-md p-8 text-center shadow-elegant">
          <AlertTriangle className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 text-2xl font-bold">Sin acceso</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tu cuenta <strong>{userEmail}</strong> no tiene rol de administrador. Contacta al
            responsable del proyecto para que te asigne el rol{" "}
            <code className="rounded bg-muted px-1">admin</code> en la tabla{" "}
            <code className="rounded bg-muted px-1">user_roles</code>.
          </p>
          <Button onClick={logout} variant="outline" className="mt-6">
            <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
          </Button>
        </Card>
      </div>
    );
  }

  const urgencyColor = (n: number): "default" | "destructive" | "secondary" =>
    n >= 4 ? "destructive" : n === 3 ? "default" : "secondary";

  const progress = Math.min(100, (stats.total / 360) * 100);

  return (
    <div className="min-h-screen bg-gradient-soft pb-16">
      <Toaster richColors position="top-center" />
      <header className="border-b border-border bg-background/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-primary" />
            <span className="font-semibold">EcoMonitor — Admin</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{userEmail}</span>
            <Button variant="outline" size="sm" onClick={exportCSV}>
              <Download className="mr-2 h-4 w-4" /> CSV
            </Button>
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" /> Salir
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        <Card className="p-5 shadow-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Progreso hacia meta
              </p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {stats.total}{" "}
                <span className="text-base font-normal text-muted-foreground">/ 360 muestras</span>
              </p>
            </div>
            <TrendingUp className="h-6 w-6 text-primary" />
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-gradient-hero transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{progress.toFixed(0)}% completado</p>
        </Card>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: "Urgencia alta (4-5)", value: stats.urgentes },
            { label: "Con plagas", value: stats.conPlagas },
            { label: "Cerca de puntos críticos", value: stats.cercaCriticos },
          ].map((s) => (
            <Card key={s.label} className="p-5 shadow-card">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{s.value}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card className="p-5 shadow-card">
            <h2 className="text-base font-semibold">Top colonias reportadas</h2>
            {topColonias.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">Sin datos aún.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {topColonias.map((c) => (
                  <li key={c.nombre} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-foreground">{c.nombre}</p>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {c.count} · {c.urgProm.toFixed(1)}/5
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${(c.count / topColonias[0].count) * 100}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 shadow-card">
            <h2 className="text-base font-semibold">Distribución de residuos</h2>
            {tipoDist.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">Sin datos aún.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {tipoDist.map((t) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-foreground">{t.label}</p>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {t.count}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${(t.count / tipoDist[0].count) * 100}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-foreground">Respuestas</h2>
          <Badge variant="secondary">{filtered.length}</Badge>
          <div className="relative ml-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar colonia, CP, referencia..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-64 pl-8"
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setUrgencyFilter(null)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                urgencyFilter == null
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-primary/40"
              }`}
            >
              Todas
            </button>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setUrgencyFilter(urgencyFilter === n ? null : n)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  urgencyFilter === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40"
                }`}
              >
                U{n}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <Card className="mt-4 p-12 text-center text-muted-foreground shadow-card">
            {responses.length === 0 ? "Aún no hay respuestas." : "Ninguna coincide con el filtro."}
          </Card>
        ) : (
          <div className="mt-4 space-y-4">
            {filtered.map((r) => (
              <Card key={r.id} className="p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={urgencyColor(r.nivel_urgencia)}>
                        Urgencia {r.nivel_urgencia}/5
                      </Badge>
                      <Badge variant="outline">CP {r.codigo_postal}</Badge>
                      {r.plagas && <Badge variant="secondary">Plagas</Badge>}
                      {r.cerca_puntos_criticos && (
                        <Badge variant="secondary">Cerca punto crítico</Badge>
                      )}
                    </div>
                    <h3 className="mt-2 font-semibold text-foreground">
                      {r.colonia_nombre}
                      {r.referencia && (
                        <span className="font-normal text-muted-foreground"> · {r.referencia}</span>
                      )}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString("es-MX")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(r.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Residuos">
                    {r.tipo_residuos.map((t) => RESIDUO_LABELS[t] ?? t).join(", ")}
                    {r.tipo_residuos_otro && ` (Otro: ${r.tipo_residuos_otro})`}
                  </Field>
                  <Field label="Antigüedad">{ANTIG_LABELS[r.antiguedad] ?? r.antiguedad}</Field>
                  <Field label="Frecuencia">{FREC_LABELS[r.frecuencia] ?? r.frecuencia}</Field>
                  <Field label="Tamaño">{TAMANO_LABELS[r.tamano] ?? r.tamano}</Field>
                  {r.plagas_detalle && <Field label="Plagas">{r.plagas_detalle}</Field>}
                  {r.latitud && r.longitud && (
                    <Field label="GPS">
                      <a
                        href={`https://www.google.com/maps?q=${r.latitud},${r.longitud}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <MapPin className="h-3 w-3" />
                        Ver en mapa
                      </a>
                    </Field>
                  )}
                </div>

                {r.foto_url && (
                  <a
                    href={r.foto_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-block"
                  >
                    <img
                      src={r.foto_url}
                      alt="Foto del reporte"
                      className="h-32 w-32 rounded-lg border border-border object-cover shadow-card"
                    />
                  </a>
                )}
                {!r.foto_url && (
                  <p className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <ImageIcon className="h-3 w-3" /> Sin foto
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-foreground">{children}</p>
    </div>
  );
}
