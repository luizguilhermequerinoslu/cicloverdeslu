import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface StepperStep {
  id: string;
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

interface StepperProps extends React.HTMLAttributes<HTMLOListElement> {
  steps: StepperStep[];
  current: number;
  completed: boolean[];
  onStepClick?: (index: number) => void;
}

/** Stepper horizontal no estilo shadcn/ui: compacto no celular, com rótulos no desktop. */
export function Stepper({ steps, current, completed, onStepClick, className, ...props }: StepperProps) {
  return (
    <ol className={cn("flex w-full items-start", className)} {...props}>
      {steps.map((step, i) => {
        const done = completed[i] && i !== current;
        const active = i === current;
        const reachable = i <= current || completed.slice(0, i).every(Boolean);
        const Icon = step.icon;
        return (
          <li key={step.id} className="flex flex-1 items-start last:flex-none">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => onStepClick?.(i)}
              aria-current={active ? "step" : undefined}
              className="group flex flex-col items-center gap-2 disabled:cursor-not-allowed md:flex-row md:items-center md:gap-3"
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all",
                  active && "border-primary bg-primary text-primary-foreground shadow-cta",
                  done && "border-primary bg-primary-soft text-primary",
                  !active && !done && "border-border bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" /> : Icon ? <Icon className="size-4" /> : i + 1}
              </span>
              <span className="hidden text-left md:block">
                <span
                  className={cn(
                    "block text-sm font-semibold",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {step.title}
                </span>
                {step.description && (
                  <span className="block text-xs text-muted-foreground">{step.description}</span>
                )}
              </span>
            </button>
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "mx-2 mt-5 h-0.5 flex-1 rounded-full transition-colors md:mx-4",
                  completed[i] ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
