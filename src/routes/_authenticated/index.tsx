import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { Building2, FileText, Gauge, Info, PlusCircle, Recycle, TrendingUp, Truck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/slu/kpi-card";
import { ManifestoCard } from "@/components/slu/manifesto-card";
import { MapaOperacional } from "@/components/slu/mapa-operacional";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { useColetasRealtime } from "@/hooks/use-coletas-realtime";
import { brl, calcularIncentivos, eficienciaReciclagem, toneladas, totalRecuperado } from "@/lib/dominio";
import { ARRECADACAO_ENTULHO, custoPorTonelada, DESCARTE_IRREGULAR_2026, CONTRATO_COLETA_SELETIVA_ANUAL, FONTES_SLU, REMUNERACAO_SLU, resumoRedeSLU } from "@/lib/referencias-slu";
import { coletasQuery, euQuery, incentivosQuery, metricasQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Painel Geral — CicloVerde SLU" },
      { name: "description", content: "Mapa de rastreabilidade operacional e indicadores de reciclagem do SLU em tempo real." },
      { property: "og:title", content: "Painel Geral — CicloVerde SLU" },
      { property: "og:description", content: "Mapa de rastreabilidade operacional e indicadores de reciclagem do SLU em tempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PainelGeral,
});

const eficienciaConfig = {
  triado: { label: "Total triado (kg)", color: "var(--chart-6)" },
  recuperado: { label: "Recuperado (kg)", color: "var(--chart-1)" },
} satisfies ChartConfig;

const incentivoConfig = { valor: { label: "Incentivo (R$)", color: "var(--ocean)" } } satisfies ChartConfig;

function PainelGeral() {
  useColetasRealtime();
  const eu = useQuery(euQuery());
  const coletas = useQuery(coletasQuery());
  const metricas = useQuery(metricasQuery());
  const valoresIncentivo = useQuery(incentivosQuery());

  const m = metricas.data;
  const recuperado = m ? totalRecuperado(m.materiais) : 0;
  const eficiencia = m ? eficienciaReciclagem(m.materiais) : 0;
  const incentivos = m && valoresIncentivo.data ? calcularIncentivos(m.materiais, valoresIncentivo.data.tabela) : null;
  const ativos = (coletas.data ?? []).filter((c) => c.status === "em_coleta" || c.status === "em_transito");
  const serie = (m?.serie ?? []).map((d) => ({
    ...d,
    rotulo: new Date(`${d.dia}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
  }));

  const hoje = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow first-letter:uppercase">{hoje}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
            Olá, {eu.data?.nome.split(" ")[0] ?? "servidor"}
          </h1>
          <p className="text-sm text-muted-foreground">Mapa de Rastreabilidade Operacional · atualização em tempo real</p>
        </div>
      </header>

      <RedeSLU />
      <DescarteIrregular />

      <p className="flex items-start gap-2 rounded-2xl border border-border/70 bg-card p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-ocean" />
        Indicadores abaixo vêm dos manifestos registrados no sistema. As equipes e coletas atuais são de demonstração até a importação dos registros operacionais do SLU.
      </p>

      <section className="flex flex-col gap-4 lg:flex-row">
        <div className="lg:flex-[1.75]">
          {coletas.isLoading ? (
            <Skeleton className="aspect-[4/5] w-full rounded-3xl sm:aspect-[16/11]" />
          ) : (
            <MapaOperacional pontos={coletas.data ?? []} />
          )}
        </div>

        <div className="flex flex-col gap-4 lg:flex-1">
          {metricas.isLoading || !m ? (
            <>
              <Skeleton className="h-36 rounded-2xl" />
              <Skeleton className="h-36 rounded-2xl" />
              <div className="flex gap-4">
                <Skeleton className="h-32 flex-1 rounded-2xl" />
                <Skeleton className="h-32 flex-1 rounded-2xl" />
              </div>
            </>
          ) : (
            <>
              <KpiCard
                tom="olive"
                icon={Recycle}
                rotulo="Material recuperado"
                valor={toneladas(recuperado)}
                detalhe={`de ${toneladas(m.total_coletado)} coletadas no período`}
              />
              <KpiCard
                tom="ocean"
                icon={TrendingUp}
                rotulo="Incentivos ambientais gerados"
                valor={brl(incentivos?.total)}
                detalhe="Calculado com os valores por tonelada vigentes"
              />
              <div className="flex gap-4">
                <KpiCard className="flex-1" icon={Gauge} rotulo="Eficiência" valor={`${eficiencia.toLocaleString("pt-BR")}%`} detalhe="recuperado/triado" />
                <KpiCard className="flex-1" icon={Truck} rotulo="Em campo" valor={ativos.length} detalhe="coletas ativas" />
              </div>
            </>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-4 lg:flex-row">
        <Card className="rounded-2xl border-border/70 p-5 shadow-card lg:flex-[1.4]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Últimos 14 dias</p>
              <h2 className="mt-1 text-lg font-semibold">Eficiência de Reciclagem</h2>
            </div>
            <span className="rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary">{eficiencia.toLocaleString("pt-BR")}%</span>
          </div>
          {metricas.isLoading ? (
            <Skeleton className="mt-4 h-60 w-full" />
          ) : (
            <ChartContainer config={eficienciaConfig} className="mt-4 aspect-auto h-60 w-full">
              <AreaChart data={serie} margin={{ left: -12, right: 8 }}>
                <defs>
                  <linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-recuperado)" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="var(--color-recuperado)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => `${Math.round(v / 1000)}t`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area dataKey="triado" type="monotone" stroke="var(--color-triado)" strokeDasharray="4 4" fill="transparent" strokeWidth={1.5} />
                <Area dataKey="recuperado" type="monotone" stroke="var(--color-recuperado)" fill="url(#gRec)" strokeWidth={2.5} />
              </AreaChart>
            </ChartContainer>
          )}
        </Card>

        <Card className="rounded-2xl border-border/70 p-5 shadow-card lg:flex-1">
          <p className="eyebrow">Por material</p>
          <h2 className="mt-1 text-lg font-semibold">Incentivos Ambientais Gerados</h2>
          {metricas.isLoading || !incentivos ? (
            <Skeleton className="mt-4 h-60 w-full" />
          ) : (
            <ChartContainer config={incentivoConfig} className="mt-4 aspect-auto h-60 w-full">
              <BarChart data={incentivos.porMaterial} layout="vertical" margin={{ left: 4, right: 12 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={76} />
                <ChartTooltip content={<ChartTooltipContent formatter={(v) => brl(Number(v))} />} />
                <Bar dataKey="valor" radius={8}>
                  {incentivos.porMaterial.map((d) => (
                    <Cell key={d.key} fill={d.key === "metal" || d.key === "plastico" ? "var(--ocean)" : "var(--chart-4)"} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </Card>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="eyebrow">Em campo agora</p>
            <h2 className="text-lg font-semibold">Manifestos ativos</h2>
          </div>
          <Link to="/manifestos" className="text-sm font-semibold text-primary hover:underline">
            Ver todos
          </Link>
        </div>
        {coletas.isLoading ? (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-52 w-72 shrink-0 rounded-2xl" />
            ))}
          </div>
        ) : ativos.length === 0 ? (
          <p className="surface p-6 text-sm text-muted-foreground">Nenhuma coleta ativa no momento.</p>
        ) : (
          <div className="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
            {ativos.map((c) => (
              <ManifestoCard key={c.id} coleta={c} className="w-[85%] shrink-0 snap-start sm:w-80" />
            ))}
          </div>
        )}
      </section>

      <ThumbBar>
        <Button asChild size="xl" variant="cta">
          <Link to="/manifestos/nova">
            <PlusCircle /> Iniciar Coleta
          </Link>
        </Button>
      </ThumbBar>
    </div>
  );
}

function RedeSLU() {
  const r = resumoRedeSLU();
  const milhoes = (CONTRATO_COLETA_SELETIVA_ANUAL / 1_000_000).toLocaleString("pt-BR");
  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="eyebrow">Dados oficiais SLU/DF</p>
          <h2 className="mt-1 text-lg font-semibold">Rede contratada de reciclagem</h2>
        </div>
        <a href={FONTES_SLU.cooperativas} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary hover:underline">
          Fonte: lista oficial (21/09/2026) e Relatório 2025
        </a>
      </div>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row">
        <div className="flex flex-wrap gap-3 lg:flex-1">
          <Dado icon={Users} valor={r.cooperativas} rotulo="cooperativas contratadas" extra={`+${r.aConfirmar} a confirmar`} />
          <Dado icon={Building2} valor={r.unidades} rotulo="galpões e unidades" extra={`${r.triagem} fazem triagem`} />
          <Dado icon={Truck} valor={r.coleta} rotulo="na coleta seletiva" extra="por região administrativa" />
          <Dado icon={FileText} valor={`R$ ${milhoes} mi`} rotulo="contrato anual da coleta seletiva" extra="pago por contrato, não por tonelada" destaque />
        </div>
        <div className="space-y-2 lg:w-80">
          <p className="text-xs font-semibold text-muted-foreground">Remuneração por tonelada triada (desde 2025)</p>
          {REMUNERACAO_SLU.map((u) => (
            <div key={u.unidade} className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-sm">
              <span>{u.unidade}</span>
              <span className="font-bold text-ocean">R$ {u.base.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/t</span>
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">Bônus de até R$ 23,90/t com condições não confirmadas. Base: entrada menos rejeito.</p>
          <p className="text-xs font-semibold text-muted-foreground">Maiores polos</p>
          <p className="text-xs">{r.porUnidade.slice(0, 3).map((u) => `${u.unidade} (${u.total})`).join(" · ")}</p>
        </div>
      </div>
    </section>
  );
}

function Dado({ icon: Icon, valor, rotulo, extra, destaque }: { icon: typeof Users; valor: string | number; rotulo: string; extra: string; destaque?: boolean }) {
  return (
    <div className="min-w-[45%] flex-1 rounded-2xl bg-muted/50 p-4 sm:min-w-[40%]">
      <Icon className={destaque ? "size-5 text-ocean" : "size-5 text-primary"} />
      <p className={`mt-2 text-2xl font-bold tracking-tight ${destaque ? "text-ocean" : ""}`}>{valor}</p>
      <p className="text-xs font-medium">{rotulo}</p>
      <p className="text-[11px] text-muted-foreground">{extra}</p>
    </div>
  );
}

function DescarteIrregular() {
  const d = DESCARTE_IRREGULAR_2026;
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const t = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  const maior = Math.max(...d.porMes.map((m) => m.t));
  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-card">
      <p className="eyebrow">Dados SLU/DF · {d.periodo}</p>
      <h2 className="mt-1 text-lg font-semibold">Remoção do descarte irregular</h2>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row">
        <div className="flex flex-wrap gap-3 lg:flex-1">
          <Dado icon={Truck} valor={`${t(d.toneladas)} t`} rotulo="recolhidas" extra={`${d.coletas.toLocaleString("pt-BR")} coletas realizadas`} />
          <Dado icon={FileText} valor={brl(d.valorPago)} rotulo="valores pagos" extra={`≈ ${brl(custoPorTonelada(d.valorPago, d.toneladas))}/t`} destaque />
          <Dado icon={TrendingUp} valor={brl(ARRECADACAO_ENTULHO.total)} rotulo="arrecadação anual com boletos de entulho" extra={`${ARRECADACAO_ENTULHO.mesesNegativos} meses com saldo negativo — conferir`} destaque />
        </div>
        <div className="space-y-2 lg:w-80">
          <p className="text-xs font-semibold text-muted-foreground">Toneladas por mês</p>
          {d.porMes.map((m) => (
            <div key={m.mes}>
              <div className="flex justify-between text-sm"><span>{m.mes}</span><span className="font-bold">{t(m.t)} t</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(m.t / maior) * 100}%` }} /></div>
            </div>
          ))}
          <p className="pt-1 text-xs font-semibold text-muted-foreground">Maiores regiões</p>
          <p className="text-xs">{d.maioresRA.map((r) => `${r.ra} (${t(r.t)} t)`).join(" · ")}</p>
          <p className="text-[11px] text-muted-foreground">Entulho e descarte irregular, separado da coleta seletiva e da triagem. Regiões entre as que aparecem no painel enviado.</p>
        </div>
      </div>
    </section>
  );
}
