import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Download, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/slu/page-header";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { urlsAssinadas } from "@/lib/arquivos";
import { TIPOS_DESTINACAO, dataHora, kg, toneladas, totalRecuperado, type TipoDestinacao } from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { coletasQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios de Destinação — CicloVerde SLU" },
      { name: "description", content: "Destinação final dos resíduos por entidade recebedora, com comprovantes e exportação." },
      { property: "og:title", content: "Relatórios de Destinação — CicloVerde SLU" },
      { property: "og:description", content: "Destinação final dos resíduos por entidade recebedora, com comprovantes e exportação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Relatorios,
});

function Relatorios() {
  const { data, isLoading } = useQuery(coletasQuery());
  const destinadas = (data ?? []).filter((c) => c.destinacao);

  const porEntidade = Object.values(
    destinadas.reduce<Record<string, { entidade: string; tipo: string; cargas: number; peso: number; recuperado: number }>>((acc, c) => {
      const k = c.destinacao!.entidade_recebedora;
      acc[k] ??= { entidade: k, tipo: c.destinacao!.tipo_destinacao, cargas: 0, peso: 0, recuperado: 0 };
      acc[k].cargas += 1;
      acc[k].peso += Number(c.pesagens?.peso_liquido ?? 0);
      acc[k].recuperado += c.triagem ? totalRecuperado(c.triagem) : 0;
      return acc;
    }, {}),
  ).sort((a, b) => b.peso - a.peso);
  const maior = Math.max(1, ...porEntidade.map((e) => e.peso));

  function exportar() {
    const linhas = [
      ["Manifesto", "Data coleta", "Equipe", "Local", "Peso líquido (kg)", "Recuperado (kg)", "Entidade", "Tipo", "Data destinação"],
      ...destinadas.map((c) => [
        c.codigo,
        dataHora(c.timestamp),
        c.equipes?.codigo ?? "",
        c.localizacao,
        String(c.pesagens?.peso_liquido ?? ""),
        String(c.triagem ? totalRecuperado(c.triagem) : ""),
        c.destinacao!.entidade_recebedora,
        TIPOS_DESTINACAO[c.destinacao!.tipo_destinacao as TipoDestinacao] ?? c.destinacao!.tipo_destinacao,
        dataHora(c.destinacao!.created_at),
      ]),
    ];
    const csv = "\uFEFF" + linhas.map((l) => l.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `destinacao-slu-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notificarSucesso("Relatório exportado!", `${destinadas.length} manifestos no arquivo.`);
  }

  async function abrirComprovante(path: string) {
    try {
      const urls = await urlsAssinadas([path]);
      if (urls[path]) window.open(urls[path], "_blank", "noopener");
    } catch (e) {
      notificarFalha(e);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Destinação final"
        titulo="Relatórios de Destinação"
        descricao="Para onde foi cada tonelada coletada, com comprovantes anexados."
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card className="rounded-2xl border-0 bg-gradient-olive p-6 text-primary-foreground shadow-card lg:w-80">
          <p className="eyebrow text-current opacity-80">Total destinado</p>
          <p className="mt-2 text-4xl font-extrabold tracking-tight">{toneladas(destinadas.reduce((s, c) => s + Number(c.pesagens?.peso_liquido ?? 0), 0))}</p>
          <p className="mt-1 text-sm opacity-85">{destinadas.length} manifestos concluídos</p>
          <p className="mt-6 text-sm opacity-85">{porEntidade.length} entidades recebedoras</p>
        </Card>

        <Card className="flex-1 rounded-2xl border-border/70 p-5 shadow-card">
          <h2 className="font-semibold">Por entidade recebedora</h2>
          <div className="mt-4 space-y-4">
            {isLoading
              ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)
              : porEntidade.map((e) => (
                  <div key={e.entidade}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <Building2 className="size-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{e.entidade}</span>
                      </span>
                      <span className="shrink-0 font-bold">{kg(e.peso)}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-ocean" style={{ width: `${(e.peso / maior) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {TIPOS_DESTINACAO[e.tipo as TipoDestinacao]} · {e.cargas} cargas
                    </p>
                  </div>
                ))}
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Manifestos destinados</h2>
        <Card className="divide-y rounded-2xl border-border/70 shadow-card">
          {isLoading
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-4 h-12" />)
            : destinadas.map((c) => (
                <div key={c.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center md:gap-6">
                  <Link to="/manifestos/$id" params={{ id: c.id }} className="md:w-48">
                    <p className="hash text-primary hover:underline">{c.codigo}</p>
                    <p className="text-xs text-muted-foreground">{dataHora(c.destinacao!.created_at)}</p>
                  </Link>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{c.destinacao!.entidade_recebedora}</p>
                    <p className="text-xs text-muted-foreground">{c.localizacao}</p>
                  </div>
                  <p className="text-sm font-bold md:w-28 md:text-right">{kg(c.pesagens?.peso_liquido)}</p>
                  <div className="md:w-40 md:text-right">
                    {c.destinacao!.comprovante_url ? (
                      <Button variant="soft" size="sm" onClick={() => abrirComprovante(c.destinacao!.comprovante_url!)}>
                        <FileText /> Comprovante
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sem comprovante</span>
                    )}
                  </div>
                </div>
              ))}
        </Card>
      </section>

      <ThumbBar>
        <Button size="xl" variant="cta" onClick={exportar} disabled={!destinadas.length}>
          <Download /> Exportar CSV
        </Button>
      </ThumbBar>
    </div>
  );
}
