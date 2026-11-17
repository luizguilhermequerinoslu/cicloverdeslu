import type { ComponentType, ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  icon: ComponentType<{ className?: string }>;
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  tom?: "olive" | "ocean" | "neutro";
  className?: string;
}

export function KpiCard({ icon: Icon, rotulo, valor, detalhe, tom = "neutro", className }: KpiCardProps) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden rounded-2xl border-border/70 p-5 shadow-card",
        tom === "olive" && "border-transparent bg-gradient-olive text-primary-foreground",
        tom === "ocean" && "border-transparent bg-gradient-ocean text-ocean-foreground",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn("eyebrow", tom !== "neutro" && "text-current opacity-80")}>{rotulo}</p>
        <span
          className={cn(
            "flex size-9 items-center justify-center rounded-xl",
            tom === "neutro" ? "bg-primary-soft text-primary" : "bg-card/15 text-current",
          )}
        >
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{valor}</p>
      {detalhe && <div className={cn("mt-1 text-sm", tom === "neutro" ? "text-muted-foreground" : "opacity-85")}>{detalhe}</div>}
    </Card>
  );
}
