import { Link } from "@tanstack/react-router";
import { ChevronRight, MapPin, Scale, Truck } from "lucide-react";

import { Card } from "@/components/ui/card";
import { ComposicaoBar } from "@/components/slu/composicao-bar";
import { StatusBadge } from "@/components/slu/status-badge";
import { STATUS_ORDEM, TIPOS_RESIDUO, dataHora, kg, type TipoResiduo } from "@/lib/dominio";
import type { Coleta } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function ManifestoCard({ coleta, className }: { coleta: Coleta; className?: string }) {
  const etapa = STATUS_ORDEM.indexOf(coleta.status);
  return (
    <Link to="/manifestos/$id" params={{ id: coleta.id }} className={cn("group block", className)}>
      <Card className="h-full rounded-2xl border-border/70 p-4 shadow-card transition-all group-hover:-translate-y-0.5 group-hover:shadow-float">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="hash text-muted-foreground">{coleta.codigo}</p>
            <h3 className="mt-1 truncate text-base font-semibold">
              {TIPOS_RESIDUO[coleta.tipo_residuo as TipoResiduo]?.label ?? coleta.tipo_residuo}
            </h3>
          </div>
          <StatusBadge status={coleta.status} />
        </div>

        <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          <p className="flex items-center gap-2 truncate">
            <MapPin className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{coleta.localizacao || "Sem referência"}</span>
          </p>
          <p className="flex items-center gap-2 truncate">
            <Truck className="size-3.5 shrink-0" />
            <span className="truncate">
              {coleta.equipes?.codigo} · {coleta.placa_veiculo ?? "—"}
            </span>
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Peso líquido</p>
            <p className="flex items-center gap-1.5 text-xl font-bold tracking-tight">
              <Scale className="size-4 text-ocean" />
              {coleta.pesagens ? kg(coleta.pesagens.peso_liquido) : "—"}
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {dataHora(coleta.timestamp)}
            <ChevronRight className="ml-auto mt-1 size-4 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>

        {coleta.triagem ? (
          <div className="mt-3">
            <ComposicaoBar composicao={coleta.triagem} />
          </div>
        ) : (
          <div className="mt-3 flex gap-1">
            {STATUS_ORDEM.map((s, i) => (
              <span key={s} className={cn("h-1 flex-1 rounded-full", i <= etapa ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        )}
      </Card>
    </Link>
  );
}
