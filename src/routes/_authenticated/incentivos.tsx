import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FileSpreadsheet, History, Save, TrendingDown, TrendingUp, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ImportarIncentivos } from "@/components/slu/importar-incentivos";
import { PageHeader } from "@/components/slu/page-header";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { supabase } from "@/integrations/supabase/client";
import { MATERIAIS, MATERIAIS_INCENTIVADOS, brlCentavos, dataHora, variacaoPercentual, type Material, type MaterialIncentivado } from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { euQuery, historicoIncentivosQuery, incentivosQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/incentivos")({
  head: () => ({
    meta: [
      { title: "Valores de Incentivo — CicloVerde SLU" },
      { name: "description", content: "Atualização dos valores de incentivo ambiental por material e histórico de alterações." },
      { property: "og:title", content: "Valores de Incentivo — CicloVerde SLU" },
      { property: "og:description", content: "Atualização dos valores de incentivo ambiental por material e histórico de alterações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Incentivos,
});

const INFO = Object.fromEntries(MATERIAIS.map((m) => [m.key, m])) as Record<Material, (typeof MATERIAIS)[number]>;

const paraTexto = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const paraNumero = (t: string) => {
  const limpo = t.trim().replace(/\./g, "").replace(",", ".");
  return limpo === "" ? NaN : Number(limpo);
};

function Variacao({ anterior, novo }: { anterior: number; novo: number }) {
  const v = variacaoPercentual(anterior, novo);
  if (v === null || v === 0) return null;
  const sobe = v > 0;
  const Icone = sobe ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", sobe ? "bg-ocean-soft text-ocean" : "bg-muted text-muted-foreground")}>
      <Icone className="size-3" />
      {sobe ? "+" : ""}
      {v.toLocaleString("pt-BR")}%
    </span>
  );
}

function Incentivos() {
  const qc = useQueryClient();
  const eu = useQuery(euQuery());
  const valores = useQuery({ ...incentivosQuery(), enabled: !!eu.data?.admin });
  const historico = useQuery({ ...historicoIncentivosQuery(), enabled: !!eu.data?.admin });

  const [rascunho, setRascunho] = useState<Partial<Record<Material, string>>>({});
  const [motivo, setMotivo] = useState("");
  const [filtro, setFiltro] = useState<Material | "todos">("todos");
  const [importando, setImportando] = useState(false);

  const atuais = valores.data?.tabela;
  useEffect(() => {
    if (atuais) setRascunho(Object.fromEntries(MATERIAIS_INCENTIVADOS.map((k) => [k, paraTexto(atuais[k] ?? 0)])));
  }, [atuais]);

  const alterados = useMemo(() => {
    if (!atuais) return [];
    return MATERIAIS_INCENTIVADOS.filter((k) => {
      const n = paraNumero(rascunho[k] ?? "");
      return Number.isFinite(n) && Math.round(n * 100) !== Math.round((atuais[k] ?? 0) * 100);
    });
  }, [rascunho, atuais]);
  const invalidos = MATERIAIS_INCENTIVADOS.filter((k) => {
    const n = paraNumero(rascunho[k] ?? "");
    return !Number.isFinite(n) || n < 0;
  });
  const motivoOk = motivo.trim().length >= 3;

  const salvar = useMutation({
    mutationFn: async ({ valores, motivo: m }: { valores: Partial<Record<MaterialIncentivado, number>>; motivo: string }) => {
      const { data, error } = await supabase.rpc("atualizar_incentivos", { p_valores: valores, p_motivo: m });
      if (error) throw error;
      return data;
    },
    onSuccess: (n) => {
      setMotivo("");
      setImportando(false);
      qc.invalidateQueries({ queryKey: ["incentivos"] });
      qc.invalidateQueries({ queryKey: ["auditoria"] });
      notificarSucesso("Valores de incentivo atualizados!", n === 1 ? "1 material alterado e selado na auditoria." : `${n} materiais alterados e selados na auditoria.`);
    },
    onError: notificarFalha,
  });

  if (eu.data && !eu.data.admin) {
    return <p className="surface p-8 text-center text-sm text-muted-foreground">Apenas administradores podem alterar os valores de incentivo.</p>;
  }

  const desfazer = () => atuais && setRascunho(Object.fromEntries(MATERIAIS_INCENTIVADOS.map((k) => [k, paraTexto(atuais[k] ?? 0)])));
  const podeSalvar = alterados.length > 0 && invalidos.length === 0 && motivoOk && !salvar.isPending;
  const listaHistorico = (historico.data ?? []).filter((h) => filtro === "todos" || h.material === filtro);
  const ultimaAtualizacao = valores.data?.linhas.reduce<string | null>((max, l) => (!max || l.updated_at > max ? l.updated_at : max), null);

  return (
    <div className="space-y-6 pb-24 md:pb-20">
      <PageHeader
        eyebrow="Administração"
        titulo="Valores de Incentivo"
        descricao="Defina quanto cada tonelada recuperada gera em incentivo ambiental. Os novos valores passam a valer no painel imediatamente."
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section className="space-y-4 lg:flex-[1.1]">
          <Card className="rounded-2xl border-border/70 p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">Valores vigentes (R$ por tonelada)</h2>
                {ultimaAtualizacao && <p className="text-xs text-muted-foreground">Atualizado em {dataHora(ultimaAtualizacao)}</p>}
              </div>
              <Button variant="soft" size="sm" className="hidden md:inline-flex" onClick={() => setImportando(true)} disabled={!atuais}>
                <FileSpreadsheet /> Importar planilha
              </Button>
            </div>

            <div className="mt-4 divide-y divide-border/70">
              {valores.isLoading || !atuais
                ? MATERIAIS_INCENTIVADOS.map((k) => <Skeleton key={k} className="my-2 h-14 rounded-xl" />)
                : MATERIAIS_INCENTIVADOS.map((k) => {
                    const info = INFO[k];
                    const texto = rascunho[k] ?? "";
                    const n = paraNumero(texto);
                    const invalido = !Number.isFinite(n) || n < 0;
                    const mudou = alterados.includes(k);
                    return (
                      <div key={k} className="flex flex-wrap items-center gap-3 py-3">
                        <span className="size-3 shrink-0 rounded-full" style={{ background: info.cor }} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Label htmlFor={`valor-${k}`} className="text-sm font-semibold">
                              {info.label}
                            </Label>
                            {mudou && !invalido && <Variacao anterior={atuais[k] ?? 0} novo={n} />}
                          </div>
                          <p className="text-xs text-muted-foreground">Atual: {brlCentavos(atuais[k])}/t</p>
                        </div>
                        <div className="relative w-40">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                          <Input
                            id={`valor-${k}`}
                            inputMode="decimal"
                            value={texto}
                            onChange={(e) => setRascunho((r) => ({ ...r, [k]: e.target.value }))}
                            aria-invalid={invalido}
                            className={cn("h-12 pl-9 text-right font-semibold tabular-nums", mudou && "border-ocean ring-1 ring-ocean/30", invalido && "border-destructive")}
                          />
                        </div>
                      </div>
                    );
                  })}
            </div>
            {invalidos.length > 0 && <p className="mt-2 text-sm text-destructive">Informe valores numéricos iguais ou maiores que zero.</p>}
            <p className="mt-3 text-xs text-muted-foreground">Rejeito não gera incentivo.</p>
          </Card>

          <Card className="rounded-2xl border-border/70 p-5 shadow-card">
            <Label htmlFor="motivo" className="font-semibold">
              Motivo da alteração
            </Label>
            <p className="text-xs text-muted-foreground">Obrigatório. Fica registrado no histórico e na Auditoria Blockchain.</p>
            <Textarea
              id="motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: Tabela de preços da cooperativa — novembro/2026"
              className="mt-3 min-h-20"
              maxLength={300}
            />
            {alterados.length > 0 && !motivoOk && <p className="mt-2 text-sm text-muted-foreground">Descreva o motivo para liberar o salvamento.</p>}
          </Card>
        </section>

        <section className="space-y-3 lg:flex-1">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <h2 className="font-semibold">Histórico de alterações</h2>
          </div>
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            {(["todos", ...MATERIAIS_INCENTIVADOS] as const).map((k) => (
              <button
                key={k}
                onClick={() => setFiltro(k)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  filtro === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {k === "todos" ? "Todos" : INFO[k].label}
              </button>
            ))}
          </div>

          {historico.isLoading ? (
            [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
          ) : listaHistorico.length === 0 ? (
            <p className="surface p-6 text-sm text-muted-foreground">
              {filtro === "todos" ? "Nenhuma alteração registrada ainda. Os valores atuais são os provisórios iniciais." : "Nenhuma alteração para este material."}
            </p>
          ) : (
            <ol className="space-y-3">
              {listaHistorico.map((h) => {
                const info = INFO[h.material];
                return (
                  <li key={h.id}>
                    <Card className="relative overflow-hidden rounded-2xl border-border/70 p-4 shadow-card">
                      <span className="absolute inset-y-0 left-0 w-1" style={{ background: info?.cor }} />
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold">{info?.label ?? h.material}</p>
                        <p className="shrink-0 text-xs text-muted-foreground">{dataHora(h.created_at)}</p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm tabular-nums">
                        <span className="text-muted-foreground line-through decoration-muted-foreground/50">{brlCentavos(h.valor_anterior)}</span>
                        <ArrowRight className="size-3.5 text-muted-foreground" />
                        <span className="font-semibold">{brlCentavos(h.valor_novo)}/t</span>
                        <Variacao anterior={h.valor_anterior} novo={h.valor_novo} />
                      </div>
                      {h.motivo && <p className="mt-2 text-sm text-foreground/80">“{h.motivo}”</p>}
                      <p className="mt-1 text-xs text-muted-foreground">por {h.alterado_por_nome || "administrador"}</p>
                    </Card>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <ThumbBar>
        {alterados.length > 0 ? (
          <Button size="xl" variant="ghost" onClick={desfazer} disabled={salvar.isPending}>
            <Undo2 /> Desfazer
          </Button>
        ) : (
          <Button size="xl" variant="soft" className="md:hidden" onClick={() => setImportando(true)} disabled={!atuais}>
            <FileSpreadsheet /> Importar
          </Button>
        )}
        <Button
          size="xl"
          variant="cta"
          onClick={() => salvar.mutate({ valores: Object.fromEntries(alterados.map((k) => [k, paraNumero(rascunho[k] ?? "")])), motivo: motivo.trim() })}
          disabled={!podeSalvar}
        >
          <Save />
          {salvar.isPending ? "Salvando…" : alterados.length > 0 ? `Salvar ${alterados.length} ${alterados.length === 1 ? "valor" : "valores"}` : "Salvar valores"}
        </Button>
      </ThumbBar>

      {atuais && (
        <ImportarIncentivos
          aberto={importando}
          aoMudarAberto={setImportando}
          atuais={atuais}
          salvando={salvar.isPending}
          aoSalvar={(valores, m) => salvar.mutate({ valores, motivo: m })}
        />
      )}
    </div>
  );
}
