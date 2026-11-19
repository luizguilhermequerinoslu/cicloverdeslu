import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link2, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/slu/page-header";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { supabase } from "@/integrations/supabase/client";
import { dataHora } from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { blocosQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/auditoria")({
  head: () => ({
    meta: [
      { title: "Auditoria Blockchain — CicloVerde SLU" },
      { name: "description", content: "Cadeia imutável de blocos com hash SHA-256 de cada registro de coleta, pesagem, triagem e destinação." },
      { property: "og:title", content: "Auditoria Blockchain — CicloVerde SLU" },
      { property: "og:description", content: "Cadeia imutável de blocos com hash SHA-256 de cada registro de coleta, pesagem, triagem e destinação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Auditoria,
});

const EVENTOS: Record<string, { label: string; cor: string }> = {
  COLETA_REGISTRADA: { label: "Coleta registrada", cor: "bg-status-coleta" },
  PESAGEM_VALIDADA: { label: "Pesagem validada", cor: "bg-ocean" },
  STATUS_EM_TRANSITO: { label: "Em trânsito", cor: "bg-status-transito" },
  TRIAGEM_CONCLUIDA: { label: "Triagem concluída", cor: "bg-status-triado" },
  STATUS_TRIADO: { label: "Status: triado", cor: "bg-status-triado" },
  DESTINACAO_FINAL: { label: "Destinação final", cor: "bg-status-destinado" },
  STATUS_DESTINADO: { label: "Status: destinado", cor: "bg-status-destinado" },
  INCENTIVO_ATUALIZADO: { label: "Incentivo atualizado", cor: "bg-ocean" },
};

interface Verificacao {
  total: number;
  integros: number;
  primeiro_bloco_invalido: number | null;
  ultimo_hash: string;
}

function Auditoria() {
  const [limite, setLimite] = useState(30);
  const blocos = useQuery(blocosQuery(limite));
  const [verificacao, setVerificacao] = useState<Verificacao | null>(null);

  const verificar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("verificar_cadeia");
      if (error) throw error;
      return (data?.[0] ?? null) as Verificacao | null;
    },
    onSuccess: (v) => {
      setVerificacao(v);
      if (v && v.primeiro_bloco_invalido === null) notificarSucesso("Cadeia íntegra!", `${v.total} blocos verificados.`);
    },
    onError: notificarFalha,
  });

  const integra = verificacao && verificacao.primeiro_bloco_invalido === null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Imutabilidade"
        titulo="Auditoria Blockchain"
        descricao="Cada registro gera um bloco cujo hash SHA-256 inclui o hash do bloco anterior. Alterar qualquer dado quebraria todos os elos seguintes."
      />

      <Card
        className={cn(
          "flex flex-col gap-4 rounded-2xl border-0 p-5 shadow-card md:flex-row md:items-center",
          verificacao ? (integra ? "bg-gradient-ocean text-ocean-foreground" : "bg-destructive text-destructive-foreground") : "bg-sidebar text-sidebar-foreground",
        )}
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card/15">
          {verificacao && !integra ? <ShieldAlert className="size-6" /> : <ShieldCheck className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {verificacao
              ? integra
                ? `Cadeia íntegra — ${verificacao.integros} de ${verificacao.total} blocos verificados`
                : `Inconsistência detectada a partir do bloco #${verificacao.primeiro_bloco_invalido}`
              : "Verifique a integridade de toda a cadeia de registros"}
          </p>
          {verificacao && <p className="hash mt-1 opacity-80">Último hash: {verificacao.ultimo_hash}</p>}
        </div>
        <Button variant="outline" className="hidden border-current/30 bg-transparent text-current hover:bg-card/10 hover:text-current md:inline-flex" onClick={() => verificar.mutate()} disabled={verificar.isPending}>
          {verificar.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Verificar integridade
        </Button>
      </Card>

      <ol className="relative space-y-3">
        {blocos.isLoading
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)
          : blocos.data?.map((b, i) => {
              const ev = EVENTOS[b.evento] ?? { label: b.evento, cor: "bg-muted-foreground" };
              return (
                <li key={b.bloco} className="animate-block-in" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                  <Card className="relative overflow-hidden rounded-2xl border-border/70 p-4 shadow-card md:p-5">
                    <span className={cn("absolute inset-y-0 left-0 w-1", ev.cor)} />
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-6">
                      <div className="md:w-48">
                        <p className="hash text-lg font-semibold">#{b.bloco}</p>
                        <p className="text-sm font-semibold">{ev.label}</p>
                        <p className="text-xs text-muted-foreground">{dataHora(b.created_at)}</p>
                        {b.coleta_id && b.coletas && (
                          <Link to="/manifestos/$id" params={{ id: b.coleta_id }} className="hash mt-1 inline-block text-primary hover:underline">
                            {b.coletas.codigo}
                          </Link>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="rounded-lg bg-muted px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Hash anterior</p>
                          <p className="hash text-muted-foreground">{b.hash_anterior}</p>
                        </div>
                        <div className="flex items-center gap-2 pl-3 text-muted-foreground">
                          <Link2 className="size-3.5" />
                          <span className="text-[11px]">encadeado</span>
                        </div>
                        <div className="rounded-lg bg-sidebar px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">Hash do bloco</p>
                          <p className="hash text-sidebar-primary">{b.hash}</p>
                        </div>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
      </ol>

      {blocos.data && blocos.data.length >= limite && (
        <div className="text-center">
          <Button variant="outline" onClick={() => setLimite((l) => l + 30)}>
            Carregar blocos anteriores
          </Button>
        </div>
      )}

      <ThumbBar className="md:hidden">
        <Button size="xl" variant="cta" onClick={() => verificar.mutate()} disabled={verificar.isPending}>
          {verificar.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Verificar integridade
        </Button>
      </ThumbBar>
    </div>
  );
}
