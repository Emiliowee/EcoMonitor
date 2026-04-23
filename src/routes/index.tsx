import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  ClipboardList,
  Lock,
  Leaf,
  MapPin,
  Shield,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "EcoMonitor — Reporta tiraderos en Navojoa" },
      {
        name: "description",
        content:
          "Encuesta anónima ciudadana del proyecto EcoMonitor para identificar y monitorear tiraderos clandestinos en Navojoa, Sonora.",
      },
    ],
  }),
});

function Index() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    supabase
      .from("survey_responses")
      .select("*", { count: "exact", head: true })
      .then(({ count: c }) => {
        if (typeof c === "number") setCount(c);
      });
  }, []);

  const progress = count != null ? Math.min(100, (count / 360) * 100) : 0;

  return (
    <div className="min-h-screen bg-gradient-soft">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-hero shadow-elegant">
              <Leaf className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <p className="text-sm font-bold leading-none text-foreground">EcoMonitor</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                Navojoa · Sonora
              </p>
            </div>
          </div>
          <Link to="/admin">
            <Button variant="ghost" size="sm">
              <Lock className="mr-2 h-4 w-4" /> Admin
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="absolute inset-x-0 top-10 -z-10 mx-auto h-64 max-w-2xl rounded-[100%] bg-gradient-hero opacity-20 blur-3xl" />

          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3 w-3" /> Proyecto académico 2026
            </span>
            <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-6xl">
              Mapeemos juntos los tiraderos de{" "}
              <span className="relative inline-block">
                <span className="relative z-10 bg-gradient-hero bg-clip-text text-transparent">
                  Navojoa
                </span>
                <span className="absolute inset-x-0 bottom-1 -z-10 h-3 bg-accent/30" />
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">
              Tu reporte es <strong className="text-foreground">100% anónimo</strong> y toma menos
              de 2 minutos. Con tu ayuda identificamos los puntos críticos de basura en la ciudad.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/encuesta">
                <Button
                  size="lg"
                  className="h-12 bg-gradient-hero px-7 text-base font-semibold text-primary-foreground shadow-elegant hover:opacity-95"
                >
                  <ClipboardList className="mr-2 h-5 w-5" /> Iniciar encuesta
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <p className="text-xs text-muted-foreground">Sin registro · Sin datos personales</p>
            </div>
          </div>

          {count != null && (
            <Card className="mx-auto mt-14 max-w-xl p-6 shadow-elegant">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Reportes ciudadanos recibidos
                  </p>
                  <p className="mt-1 text-4xl font-bold tabular-nums text-foreground">
                    {count}
                    <span className="ml-1 text-lg font-normal text-muted-foreground">/ 360</span>
                  </p>
                </div>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                  <MapPin className="h-6 w-6 text-primary" />
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-gradient-hero transition-all duration-700"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Meta: 360 muestras para el análisis académico.{" "}
                <strong className="text-foreground">Faltan {Math.max(0, 360 - count)}.</strong>
              </p>
            </Card>
          )}
        </section>

        <section className="pb-16">
          <h2 className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            ¿Cómo funciona?
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: MapPin,
                title: "Ubica el tiradero",
                text: "Escribe tu código postal y elige la colonia, o márcalo directo en el mapa de Navojoa.",
                step: "1",
              },
              {
                icon: ClipboardList,
                title: "Responde 3 pasos",
                text: "Tipo de residuos, tamaño y nivel de urgencia. Menos de 2 minutos.",
                step: "2",
              },
              {
                icon: Shield,
                title: "Envío anónimo",
                text: "Sin nombre, sin correo, sin cuenta. Tu identidad nunca se guarda.",
                step: "3",
              },
            ].map((f) => (
              <Card
                key={f.title}
                className="relative p-6 shadow-card transition-shadow hover:shadow-elegant"
              >
                <span className="absolute right-4 top-4 text-5xl font-bold leading-none text-primary/10">
                  {f.step}
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  <f.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="pb-20">
          <Card className="overflow-hidden p-0 shadow-elegant">
            <div className="grid gap-0 sm:grid-cols-2">
              <div className="flex flex-col justify-center gap-4 p-8 sm:p-10">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent/20 px-2.5 py-1 text-xs font-medium text-accent-foreground">
                  <Clock className="h-3 w-3" /> Menos de 2 minutos
                </span>
                <h2 className="text-balance text-2xl font-bold leading-tight text-foreground sm:text-3xl">
                  Cada reporte ayuda a priorizar la limpieza de tu colonia.
                </h2>
                <p className="text-sm text-muted-foreground sm:text-base">
                  Los datos se usan únicamente con fines académicos y servirán como base para
                  proponer acciones concretas en la comunidad.
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <Link to="/encuesta">
                    <Button className="bg-primary text-primary-foreground shadow-elegant hover:bg-primary/90">
                      Reportar ahora <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="relative hidden bg-gradient-hero sm:block">
                <div className="absolute inset-0 flex items-center justify-center p-8">
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div
                        key={i}
                        className="aspect-square rounded-lg bg-white/15 backdrop-blur-sm"
                        style={{
                          animationDelay: `${i * 100}ms`,
                          opacity: 0.4 + Math.random() * 0.6,
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-6 text-white/95">
                  <p className="text-xs uppercase tracking-wider text-white/70">Navojoa, Sonora</p>
                  <p className="mt-1 text-lg font-semibold">160,000+ habitantes</p>
                </div>
              </div>
            </div>
          </Card>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center">
        <p className="text-sm text-muted-foreground">
          EcoMonitor · Proyecto académico · Navojoa, Sonora
        </p>
      </footer>
    </div>
  );
}
