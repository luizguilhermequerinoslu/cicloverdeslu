import { Badge } from "@/components/ui/badge";
import { STATUS, type StatusColeta } from "@/lib/dominio";
import { cn } from "@/lib/utils";

const DOT: Record<StatusColeta, string> = {
  em_coleta: "bg-status-coleta",
  em_transito: "bg-status-transito",
  triado: "bg-status-triado",
  destinado: "bg-status-destinado",
};

export function StatusBadge({ status, className }: { status: StatusColeta; className?: string }) {
  const ativo = status === "em_coleta" || status === "em_transito";
  return (
    <Badge variant={status} className={className}>
      <span className="relative flex size-2">
        {ativo && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", DOT[status])} />}
        <span className={cn("relative inline-flex size-2 rounded-full", DOT[status])} />
      </span>
      {STATUS[status].label}
    </Badge>
  );
}

export const STATUS_DOT = DOT;
