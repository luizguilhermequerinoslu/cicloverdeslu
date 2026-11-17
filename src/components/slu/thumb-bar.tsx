import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Barra de ações na "thumb zone": fixa acima da navegação inferior no celular,
 * flutuante no canto inferior direito no desktop.
 */
export function ThumbBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2",
        "md:inset-x-auto md:bottom-6 md:right-8 md:px-0 md:pb-0",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 rounded-2xl border border-border/70 bg-card/95 p-2 shadow-float backdrop-blur",
          "[&>*]:flex-1 md:[&>*]:flex-none",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
