import { Recycle } from "lucide-react";

import { cn } from "@/lib/utils";

export function Marca({ className, claro = false }: { className?: string; claro?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-olive text-primary-foreground shadow-cta">
        <Recycle className="size-5" />
      </span>
      <span className="leading-tight">
        <span className={cn("block text-[15px] font-bold tracking-tight", claro ? "text-sidebar-accent-foreground" : "text-foreground")}>
          CicloVerde <span className={claro ? "text-sidebar-primary" : "text-primary"}>SLU</span>
        </span>
        <span className={cn("block text-[11px]", claro ? "text-sidebar-muted" : "text-muted-foreground")}>Rastreabilidade de resíduos</span>
      </span>
    </div>
  );
}
