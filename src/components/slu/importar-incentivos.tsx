import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Info, MinusCircle, RefreshCw, Sparkles, Upload, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { MATERIAIS, MATERIAIS_INCENTIVADOS, brlCentavos, type MaterialIncentivado, type TabelaIncentivos } from "@/lib/dominio";
import { analisarImportacaoIncentivos, type LinhaAnalisada, type RespostaAnalise } from "@/lib/analise-incentivos.functions";
import { TAMANHO_MAXIMO_ARQUIVO, lerCsv, validarPlanilha, type Celula, type LinhaPrevia, type ResultadoImportacao } from "@/lib/importar-incentivos";
import { cn } from "@/lib/utils";

const ROTULO = Object.fromEntries(MATERIAIS.map((m) => [m.key, m.label])) as Record<string, string>;
const ACEITOS = ".xlsx,.xls,.ods,.csv,.txt";

async function lerArquivo(arquivo: File): Promise<{ linhas: Celula[][]; aviso?: string | undefined }> {
  const ext = arquivo.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "csv" || ext === "txt") return { linhas: lerCsv(await arquivo.text()) };
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await arquivo.arrayBuffer(), { type: "array" });
  const aba = wb.SheetNames[0];
  if (!aba) return { linhas: [] };
  const linhas = XLSX.utils.sheet_to_json<Celula[]>(wb.Sheets[aba]!, { header: 1, raw: true, defval: null, blankrows: false });
  return { linhas, aviso: wb.SheetNames.length > 1 ? `A planilha tem ${wb.SheetNames.length} abas; foi lida apenas a primeira ("${aba}").` : undefined };
}

async function baixarModelo(atuais: TabelaIncentivos) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([["Material", "Valor (R$/t)"], ...MATERIAIS_INCENTIVADOS.map((k) => [ROTULO[k], atuais[k] ?? 0])]);
  ws["!cols"] = [{ wch: 16 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Incentivos");
  XLSX.writeFile(wb, `modelo-incentivos-slu-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

const SITUACAO: Record<LinhaPrevia["situacao"], { rotulo: string; icone: typeof CheckCircle2; classe: string }> = {
  alterar: { rotulo: "Será alterado", icone: CheckCircle2, classe: "text-ocean" },
  igual: { rotulo: "Sem mudança", icone: MinusCircle, classe: "text-muted-foreground" },
  ignorado: { rotulo: "Ignorado", icone: MinusCircle, classe: "text-muted-foreground" },
  erro: { rotulo: "Corrigir", icone: XCircle, classe: "text-destructive" },
};

const NIVEL = {
  revisar: { rotulo: "Revisar", classe: "bg-destructive/10 text-destructive", borda: "border-destructive/30 bg-destructive/5" },
  atencao: { rotulo: "Atenção", classe: "bg-status-coleta-soft text-status-coleta", borda: "border-status-coleta/30 bg-status-coleta-soft/60" },
  normal: { rotulo: "Coerente", classe: "bg-ocean-soft text-ocean", borda: "border-border/70 bg-muted/40" },
} as const;

function LinhaDaPrevia({ l, ia }: { l: LinhaPrevia; ia?: LinhaAnalisada | undefined }) {
  const s = SITUACAO[l.situacao];
  return (
    <li className={cn("flex gap-3 px-4 py-3", l.situacao === "erro" && "bg-destructive/5")}>
      <s.icone className={cn("mt-0.5 size-4 shrink-0", s.classe)} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="font-semibold">
            {l.material ? ROTULO[l.material] : l.materialOriginal || "—"}
            <span className="ml-2 text-xs font-normal text-muted-foreground">linha {l.linha}</span>
          </p>
          <p className={cn("text-xs font-semibold", s.classe)}>{s.rotulo}</p>
        </div>
        {l.situacao === "alterar" && (
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm tabular-nums">
            <span className="text-muted-foreground line-through decoration-muted-foreground/50">{brlCentavos(l.atual)}</span>
            <ArrowRight className="size-3.5 text-muted-foreground" />
            <span className="font-semibold">{brlCentavos(l.valor)}/t</span>
            {l.variacao !== null && (
              <span className="text-xs font-semibold text-ocean">
                ({l.variacao > 0 ? "+" : ""}
                {l.variacao.toLocaleString("pt-BR")}%)
              </span>
            )}
          </p>
        )}
        {l.mensagem && <p className={cn("mt-0.5 text-sm", l.situacao === "erro" ? "text-destructive" : "text-muted-foreground")}>{l.mensagem}</p>}
        {l.aviso && (
          <p className="mt-0.5 flex items-center gap-1 text-sm text-status-coleta">
            <AlertTriangle className="size-3.5" /> {l.aviso}
          </p>
        )}
        {ia && (
          <div className={cn("mt-2 rounded-xl border px-3 py-2", NIVEL[ia.nivel].borda)}>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide", NIVEL[ia.nivel].classe)}>
              <Sparkles className="size-3" /> {NIVEL[ia.nivel].rotulo}
            </span>
            <p className="mt-1 text-sm text-foreground/85">{ia.explicacao}</p>
          </div>
        )}
      </div>
    </li>
  );
}

export function ImportarIncentivos({
  aberto,
  aoMudarAberto,
  atuais,
  salvando,
  aoSalvar,
}: {
  aberto: boolean;
  aoMudarAberto: (v: boolean) => void;
  atuais: TabelaIncentivos;
  salvando: boolean;
  aoSalvar: (valores: Partial<Record<MaterialIncentivado, number>>, motivo: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [motivo, setMotivo] = useState("");
  const [lendo, setLendo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [analise, setAnalise] = useState<RespostaAnalise | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [conferido, setConferido] = useState(false);
  const pedidoAtual = useRef(0);
  const analisar = useServerFn(analisarImportacaoIncentivos);

  const reiniciar = () => {
    pedidoAtual.current++;
    setArquivo(null);
    setResultado(null);
    setMotivo("");
    setAnalise(null);
    setAnalisando(false);
    setConferido(false);
  };

  async function rodarAnalise(r: ResultadoImportacao) {
    const linhas = r.linhas
      .filter((l) => l.situacao === "alterar" && l.material && l.valor !== null)
      .map((l) => ({ linha: l.linha, material: l.material!, proposto: l.valor! }));
    if (!linhas.length) return;
    const id = ++pedidoAtual.current;
    setAnalise(null);
    setConferido(false);
    setAnalisando(true);
    try {
      const resp = await analisar({ data: { linhas } });
      if (id === pedidoAtual.current) setAnalise(resp);
    } catch {
      if (id === pedidoAtual.current) setAnalise({ ok: false, erro: "Falha na conexão com a análise de IA. Tente novamente.", status: 0 });
    } finally {
      if (id === pedidoAtual.current) setAnalisando(false);
    }
  }

  async function processar(f: File | undefined) {
    if (!f) return;
    pedidoAtual.current++;
    setAnalise(null);
    setAnalisando(false);
    setConferido(false);
    setArquivo(f.name);
    setMotivo(`Importação da planilha "${f.name}"`);
    if (f.size > TAMANHO_MAXIMO_ARQUIVO) {
      setResultado({ linhas: [], erros: ["Arquivo muito grande (máximo 2 MB)."], avisos: [], alteracoes: {}, ausentes: [], valido: false });
      return;
    }
    setLendo(true);
    try {
      const { linhas, aviso } = await lerArquivo(f);
      const r = validarPlanilha(linhas, atuais);
      if (aviso) r.avisos.unshift(aviso);
      setResultado(r);
      if (r.valido) void rodarAnalise(r);
    } catch {
      setResultado({ linhas: [], erros: ["Não foi possível ler o arquivo. Envie uma planilha Excel (.xlsx), LibreOffice (.ods) ou CSV."], avisos: [], alteracoes: {}, ausentes: [], valido: false });
    } finally {
      setLendo(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const qtd = resultado ? Object.keys(resultado.alteracoes).length : 0;
  const motivoOk = motivo.trim().length >= 3;
  const porLinha = new Map(analise?.ok ? analise.linhas.map((l) => [l.linha, l]) : []);
  const qtdRevisar = analise?.ok ? analise.linhas.filter((l) => l.nivel === "revisar").length : 0;
  const qtdAtencao = analise?.ok ? analise.linhas.filter((l) => l.nivel === "atencao").length : 0;
  const precisaConferir = qtdRevisar > 0 && !conferido;

  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        if (!v) reiniciar();
        aoMudarAberto(v);
      }}
    >
      <DialogContent
        className={cn(
          "flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl sm:rounded-2xl",
          "top-auto bottom-0 translate-y-0 rounded-t-3xl sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%]",
        )}
      >
        <DialogHeader className="border-b border-border/70 px-5 pb-4 pt-5 text-left">
          <DialogTitle>Importar valores de planilha</DialogTitle>
          <DialogDescription>Confira a prévia antes de salvar. Nada é alterado até você confirmar.</DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <input ref={inputRef} type="file" accept={ACEITOS} className="hidden" onChange={(e) => processar(e.target.files?.[0])} />

          {!resultado ? (
            <>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastando(true);
                }}
                onDragLeave={() => setArrastando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastando(false);
                  processar(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                  arrastando ? "border-primary bg-primary-soft" : "border-border hover:border-primary/60 hover:bg-muted/50",
                )}
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <FileSpreadsheet className="size-6" />
                </span>
                <span className="font-semibold">{lendo ? "Lendo planilha…" : "Toque para escolher ou arraste o arquivo aqui"}</span>
                <span className="text-sm text-muted-foreground">Excel (.xlsx, .xls), LibreOffice (.ods) ou CSV · até 2 MB</span>
              </button>

              <div className="rounded-2xl bg-muted/60 p-4 text-sm">
                <p className="font-semibold">Formato esperado</p>
                <p className="mt-1 text-muted-foreground">
                  Uma coluna <strong>Material</strong> e uma coluna <strong>Valor (R$/t)</strong>. Materiais aceitos: Papel, Plástico, Vidro, Metal e Orgânicos. Os
                  materiais que não estiverem na planilha mantêm o valor atual.
                </p>
                <Button variant="link" className="mt-1 h-auto p-0" onClick={() => baixarModelo(atuais)}>
                  <Download /> Baixar modelo com os valores atuais
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl border border-border/70 p-3">
                <FileSpreadsheet className="size-5 shrink-0 text-primary" />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{arquivo}</p>
                <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
                  <Upload /> Trocar
                </Button>
              </div>

              {resultado.erros.map((e) => (
                <p key={e} className="flex gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <XCircle className="mt-0.5 size-4 shrink-0" /> {e}
                </p>
              ))}
              {resultado.avisos.map((a) => (
                <p key={a} className="flex gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
                  <Info className="mt-0.5 size-4 shrink-0" /> {a}
                </p>
              ))}

              {resultado.valido && (
                <section className="rounded-2xl border border-ocean/25 bg-ocean-soft/50 p-4" aria-live="polite">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 font-semibold text-ocean">
                      <Sparkles className="size-4" /> Análise de variações com IA
                    </p>
                    {!analisando && analise && (
                      <Button variant="ghost" size="sm" onClick={() => rodarAnalise(resultado)}>
                        <RefreshCw /> Analisar de novo
                      </Button>
                    )}
                  </div>
                  {analisando ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm text-muted-foreground">Comparando cada valor com o histórico do material…</p>
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  ) : analise?.ok ? (
                    <>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", NIVEL.revisar.classe)}>{qtdRevisar} para revisar</span>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", NIVEL.atencao.classe)}>{qtdAtencao} com atenção</span>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", NIVEL.normal.classe)}>
                          {analise.linhas.length - qtdRevisar - qtdAtencao} coerentes
                        </span>
                      </div>
                      <p className="mt-2 text-sm">{analise.resumo}</p>
                      <p className="mt-2 text-xs text-muted-foreground">Gerado por IA a partir do histórico registrado. Confira antes de salvar.</p>
                    </>
                  ) : analise && !analise.ok ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-sm text-destructive">{analise.erro}</p>
                      {analise.status !== 402 && analise.status !== 403 && (
                        <Button variant="outline" size="sm" onClick={() => rodarAnalise(resultado)}>
                          <RefreshCw /> Tentar novamente
                        </Button>
                      )}
                    </div>
                  ) : null}
                </section>
              )}

              {resultado.linhas.length > 0 && (
                <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70">
                  {resultado.linhas.map((l) => (
                    <LinhaDaPrevia key={l.linha} l={l} ia={porLinha.get(l.linha)} />
                  ))}
                </ul>
              )}

              {qtdRevisar > 0 && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                  <Checkbox checked={conferido} onCheckedChange={(v) => setConferido(v === true)} className="mt-0.5" />
                  <span>
                    Conferi {qtdRevisar === 1 ? "a linha marcada" : `as ${qtdRevisar} linhas marcadas`} para revisão e quero salvar mesmo assim.
                  </span>
                </label>
              )}

              {resultado.valido && (
                <div>
                  <Label htmlFor="motivo-importacao" className="font-semibold">
                    Motivo da alteração
                  </Label>
                  <Textarea id="motivo-importacao" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-2 min-h-16" maxLength={300} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="safe-bottom flex gap-2 border-t border-border/70 bg-card px-5 py-3 [&>*]:flex-1 sm:[&>*]:flex-none sm:justify-end">
          <Button size="xl" variant="ghost" onClick={() => aoMudarAberto(false)} disabled={salvando}>
            Cancelar
          </Button>
          {!resultado && (
            <Button size="xl" variant="cta" onClick={() => inputRef.current?.click()} disabled={lendo}>
              <Upload /> {lendo ? "Lendo…" : "Escolher planilha"}
            </Button>
          )}
          {resultado && (
            <Button
              size="xl"
              variant="cta"
              disabled={!resultado.valido || !motivoOk || salvando || analisando || precisaConferir}
              onClick={() => aoSalvar(resultado.alteracoes, motivo.trim())}
            >
              <CheckCircle2 />
              {salvando ? "Salvando…" : analisando ? "Analisando…" : qtd > 0 ? `Salvar ${qtd} ${qtd === 1 ? "valor" : "valores"}` : "Salvar"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
