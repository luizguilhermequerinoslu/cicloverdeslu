import type { ReactNode } from "react";

export function PageHeader({ eyebrow, titulo, descricao, acoes }: { eyebrow?: string; titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="hidden items-center gap-2 md:flex">{acoes}</div>}
    </header>
  );
}
