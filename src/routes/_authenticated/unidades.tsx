import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Factory, Truck } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ComposicaoBar } from "@/components/slu/composicao-bar";
import { PageHeader } from "@/components/slu/page-header";
import { StatusBadge } from "@/components/slu/status-badge";
import { useColetasRealtime } from "@/hooks/use-coletas-realtime";
import { TIPOS_RESIDUO, UNIDADES_TRIAGEM, dataHora, kg, type TipoResiduo } from "@/lib/dominio";
import { coletasQuery, metricasQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/unidades")({
  head: () => ({
    meta: [
      { title: "Unidades de Triagem — CicloVerde SLU" },
      { name: "description", content: "Fila de cargas em trânsito e desempenho de recuperação de cada unidade de triagem." },
      { property: "og:title", content: "Unidades de Triagem — CicloVerde SLU" },
      { property: "og:description", content: "Fila de cargas em trânsito e desempenho de recuperação de cada unidade de triagem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Unidades,
});

function Unidades() {
  useColetasRealtime();
  const coletas = useQuery(coletasQuery());
  const metricas = useQuery(metricasQuery());
  const fila = (coletas.data ?? []).filter((c) => c.status === "em_transito");
  const triadas = (coletas.data ?? []).filter((c) => c.triagem).slice(0, 8);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Triagem" titulo="Unidades de Triagem" descricao="Cargas aguardando separação e o desempenho de cada unidade." />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <section className="space-y-3 lg:flex-1">
          <div className="flex items-center gap-2">
            <Truck className="size-4 text-ocean" />
            <h2 className="font-semibold">Fila de chegada</h2>
            <span className="rounded-full bg-ocean-soft px-2 py-0.5 text-xs font-bold text-ocean">{fila.length}</span>
          </div>
          {coletas.isLoading ? (
            [0, 1].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
          ) : fila.length === 0 ? (
            <p className="surface p-5 text-sm text-muted-foreground">Nenhuma carga em trânsito.</p>
          ) : (
            fila.map((c) => (
              <Link key={c.id} to="/manifestos/$id" params={{ id: c.id }} className="group block">
                <Card className="flex items-center gap-4 rounded-2xl border-border/70 p-4 shadow-card transition-shadow group-hover:shadow-float">
                  <div className="min-w-0 flex-1">
                    <p className="hash text-muted-foreground">{c.codigo}</p>
                    <p className="truncate font-semibold">{TIPOS_RESIDUO[c.tipo_residuo as TipoResiduo]?.label} · {kg(c.pesagens?.peso_liquido)}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.localizacao}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={c.status} />
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      Triar <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </section>

        <section className="space-y-3 lg:flex-[1.4]">
          <div className="flex items-center gap-2">
            <Factory className="size-4 text-primary" />
            <h2 className="font-semibold">Desempenho por unidade</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {metricas.isLoading
              ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36 rounded-2xl sm:basis-[calc(50%-0.375rem)]" />)
              : UNIDADES_TRIAGEM.map((u) => {
                  const d = metricas.data?.por_unidade.find((p) => p.unidade === u);
                  const rec = Number(d?.recuperado ?? 0);
                  const rej = Number(d?.rejeito ?? 0);
                  const taxa = rec + rej > 0 ? Math.round((rec / (rec + rej)) * 100) : 0;
                  return (
                    <Card key={u} className="rounded-2xl border-border/70 p-5 shadow-card sm:basis-[calc(50%-0.375rem)]">
                      <p className="text-sm font-semibold">{u}</p>
                      <p className="mt-2 text-3xl font-bold tracking-tight text-primary">{taxa}%</p>
                      <p className="text-xs text-muted-foreground">taxa de recuperação</p>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gradient-olive" style={{ width: `${taxa}%` }} />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {d?.triagens ?? 0} triagens · {kg(rec)} recuperados
                      </p>
                    </Card>
                  );
                })}
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Triagens recentes</h2>
        <Card className="divide-y rounded-2xl border-border/70 shadow-card">
          {coletas.isLoading
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-4 h-12" />)
            : triadas.map((c) => (
                <Link key={c.id} to="/manifestos/$id" params={{ id: c.id }} className="flex flex-col gap-2 p-4 hover:bg-muted/50 md:flex-row md:items-center md:gap-6">
                  <div className="md:w-56">
                    <p className="hash text-muted-foreground">{c.codigo}</p>
                    <p className="text-sm font-semibold">{c.triagem?.unidade}</p>
                  </div>
                  <div className="flex-1">{c.triagem && <ComposicaoBar composicao={c.triagem} />}</div>
                  <p className="text-xs text-muted-foreground md:w-32 md:text-right">{dataHora(c.triagem?.created_at)}</p>
                </Link>
              ))}
        </Card>
      </section>
    </div>
  );
}
