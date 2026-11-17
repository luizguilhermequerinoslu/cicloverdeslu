import { MATERIAIS, type Composicao } from "@/lib/dominio";

export function ComposicaoBar({ composicao, legenda = false }: { composicao: Composicao; legenda?: boolean }) {
  const total = MATERIAIS.reduce((s, m) => s + Number(composicao[m.key] ?? 0), 0);
  return (
    <div className="space-y-2">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          MATERIAIS.map((m) => {
            const v = Number(composicao[m.key] ?? 0);
            if (!v) return null;
            return <span key={m.key} style={{ width: `${(v / total) * 100}%`, background: m.cor }} title={`${m.label}: ${v} kg`} />;
          })}
      </div>
      {legenda && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {MATERIAIS.map((m) => (
            <span key={m.key} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: m.cor }} />
              {m.label} <span className="font-medium text-foreground">{total ? Math.round((Number(composicao[m.key] ?? 0) / total) * 100) : 0}%</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
