import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PlusCircle, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ManifestoCard } from "@/components/slu/manifesto-card";
import { PageHeader } from "@/components/slu/page-header";
import { STATUS_DOT } from "@/components/slu/status-badge";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { useColetasRealtime } from "@/hooks/use-coletas-realtime";
import { STATUS, STATUS_ORDEM, type StatusColeta } from "@/lib/dominio";
import { coletasQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/manifestos/")({
  head: () => ({
    meta: [
      { title: "Manifestos de Coleta — CicloVerde SLU" },
      { name: "description", content: "Todos os manifestos de resíduos com status de coleta, trânsito, triagem e destinação." },
      { property: "og:title", content: "Manifestos de Coleta — CicloVerde SLU" },
      { property: "og:description", content: "Todos os manifestos de resíduos com status de coleta, trânsito, triagem e destinação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Manifestos,
});

function Manifestos() {
  useColetasRealtime();
  const { data, isLoading } = useQuery(coletasQuery());
  const [filtro, setFiltro] = useState<StatusColeta | "todos">("todos");
  const [busca, setBusca] = useState("");

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data ?? []).filter(
      (c) =>
        (filtro === "todos" || c.status === filtro) &&
        (!q || c.codigo.toLowerCase().includes(q) || c.localizacao.toLowerCase().includes(q) || c.equipes?.codigo.toLowerCase().includes(q)),
    );
  }, [data, filtro, busca]);

  const contagem = (s: StatusColeta | "todos") => (data ?? []).filter((c) => s === "todos" || c.status === s).length;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Rastreabilidade" titulo="Manifestos de Coleta" descricao="Cada manifesto acompanha o resíduo da coleta até a destinação final." />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:w-80">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar código, local ou equipe" value={busca} onChange={(e) => setBusca(e.target.value)} className="h-11 rounded-xl bg-card pl-10" />
        </div>
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {(["todos", ...STATUS_ORDEM] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFiltro(s)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors",
                filtro === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              {s !== "todos" && <span className={cn("size-2 rounded-full", STATUS_DOT[s])} />}
              {s === "todos" ? "Todos" : STATUS[s].label}
              <span className={cn("text-xs", filtro === s ? "opacity-80" : "text-muted-foreground")}>{contagem(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="mb-4 h-52 break-inside-avoid rounded-2xl" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <div className="surface p-10 text-center text-sm text-muted-foreground">Nenhum manifesto encontrado.</div>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
          {lista.map((c) => (
            <ManifestoCard key={c.id} coleta={c} className="mb-4 break-inside-avoid" />
          ))}
        </div>
      )}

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
