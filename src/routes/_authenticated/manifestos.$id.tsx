import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Factory,
  FileCheck2,
  Loader2,
  MapPin,
  Package,
  Scale,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ComposicaoBar } from "@/components/slu/composicao-bar";
import { FotoUpload } from "@/components/slu/foto-upload";
import { MapaOperacional } from "@/components/slu/mapa-operacional";
import { StatusBadge } from "@/components/slu/status-badge";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { supabase } from "@/integrations/supabase/client";
import { urlsAssinadas } from "@/lib/arquivos";
import {
  MATERIAIS,
  STATUS_ORDEM,
  TIPOS_DESTINACAO,
  TIPOS_RESIDUO,
  UNIDADES_TRIAGEM,
  dataHora,
  eficienciaReciclagem,
  hashCurto,
  kg,
  type Composicao,
  type TipoDestinacao,
  type TipoResiduo,
} from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { blocosDaColetaQuery, coletaQuery, type Coleta } from "@/lib/queries";
import { COOPERATIVAS_SLU, FONTES_SLU, cooperativaPorSigla, entidadeCooperativa } from "@/lib/referencias-slu";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/manifestos/$id")({
  head: () => ({
    meta: [
      { title: "Manifesto de coleta — CicloVerde SLU" },
      { name: "description", content: "Rastreabilidade completa do manifesto: coleta, transporte, pesagem, triagem e destinação." },
      { property: "og:title", content: "Manifesto de coleta — CicloVerde SLU" },
      { property: "og:description", content: "Rastreabilidade completa do manifesto: coleta, transporte, pesagem, triagem e destinação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Manifesto,
});

const ETAPAS = [
  { id: "coleta", label: "Coleta", icon: MapPin, evento: "COLETA_REGISTRADA" },
  { id: "pesagem", label: "Pesagem", icon: Scale, evento: "PESAGEM_VALIDADA" },
  { id: "transporte", label: "Transporte", icon: Truck, evento: "STATUS_EM_TRANSITO" },
  { id: "triagem", label: "Triagem", icon: Factory, evento: "TRIAGEM_CONCLUIDA" },
  { id: "destinacao", label: "Destinação", icon: FileCheck2, evento: "DESTINACAO_FINAL" },
] as const;

const EVENTO_LABEL: Record<string, string> = {
  COLETA_REGISTRADA: "Coleta registrada",
  PESAGEM_VALIDADA: "Pesagem validada",
  STATUS_EM_TRANSITO: "Saída para transporte",
  STATUS_TRIADO: "Status: triado",
  STATUS_DESTINADO: "Status: destinado",
  TRIAGEM_CONCLUIDA: "Triagem concluída",
  DESTINACAO_FINAL: "Destinação final",
};

function invalidar(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["coletas"] });
  qc.invalidateQueries({ queryKey: ["metricas"] });
  qc.invalidateQueries({ queryKey: ["auditoria"] });
}

function Manifesto() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const coleta = useQuery(coletaQuery(id));
  const blocos = useQuery(blocosDaColetaQuery(id));
  const [triagemAberta, setTriagemAberta] = useState(false);
  const [destinoAberto, setDestinoAberto] = useState(false);

  const c = coleta.data;
  const caminhos = c
    ? [...c.fotos.map((f) => f.path), c.pesagens?.foto_path, c.triagem?.foto_path, c.destinacao?.comprovante_url].filter((p): p is string => !!p)
    : [];
  const urls = useQuery({
    queryKey: ["arquivos", id, caminhos.join("|")],
    queryFn: () => urlsAssinadas(caminhos),
    enabled: caminhos.length > 0,
  });

  const transporte = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("coletas").update({ status: "em_transito" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      notificarSucesso("Transporte iniciado!", "Saída do caminhão registrada na cadeia de auditoria.");
    },
    onError: notificarFalha,
  });

  if (coleta.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="flex flex-col gap-4 lg:flex-row">
          <Skeleton className="h-96 rounded-2xl lg:flex-[1.5]" />
          <Skeleton className="h-96 rounded-2xl lg:flex-1" />
        </div>
      </div>
    );
  }
  if (!c) {
    return (
      <div className="surface p-10 text-center">
        <p className="font-semibold">Manifesto não encontrado.</p>
        <Button asChild variant="link">
          <Link to="/manifestos">Voltar aos manifestos</Link>
        </Button>
      </div>
    );
  }

  const eventos = new Map((blocos.data ?? []).map((b) => [b.evento, b]));
  const ordem = STATUS_ORDEM.indexOf(c.status);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button asChild variant="ghost" size="icon" className="mt-1 shrink-0 rounded-full">
          <Link to="/manifestos" aria-label="Voltar">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="hash text-muted-foreground">{c.codigo}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{TIPOS_RESIDUO[c.tipo_residuo as TipoResiduo]?.label ?? c.tipo_residuo}</h1>
            <StatusBadge status={c.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {c.localizacao} · {c.equipes?.codigo} {c.equipes?.nome}
          </p>
        </div>
      </div>

      {/* Linha de rastreabilidade */}
      <Card className="rounded-2xl border-border/70 p-4 shadow-card md:p-5">
        <ol className="scrollbar-none flex gap-1 overflow-x-auto">
          {ETAPAS.map((e, i) => {
            const b = eventos.get(e.evento);
            const feito = !!b;
            const atual = !feito && (i === 0 || !!eventos.get(ETAPAS[i - 1]?.evento ?? ""));
            return (
              <li key={e.id} className="flex min-w-[7.5rem] flex-1 flex-col items-center text-center">
                <div className="flex w-full items-center">
                  <span className={cn("h-0.5 flex-1", i === 0 ? "bg-transparent" : feito || atual ? "bg-primary" : "bg-border")} />
                  <span
                    className={cn(
                      "flex size-11 items-center justify-center rounded-full border-2",
                      feito && "border-primary bg-primary text-primary-foreground",
                      atual && "border-ocean bg-ocean-soft text-ocean",
                      !feito && !atual && "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {feito ? <CheckCircle2 className="size-5" /> : <e.icon className="size-5" />}
                  </span>
                  <span className={cn("h-0.5 flex-1", i === ETAPAS.length - 1 ? "bg-transparent" : feito ? "bg-primary" : "bg-border")} />
                </div>
                <p className="mt-2 text-sm font-semibold">{e.label}</p>
                <p className="text-[11px] text-muted-foreground">{b ? dataHora(b.created_at) : atual ? "Próxima etapa" : "Pendente"}</p>
                {b && <p className="hash mt-0.5 text-[10px] text-ocean">#{b.bloco}</p>}
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex flex-col gap-4 lg:flex-[1.5]">
          <Card className="overflow-hidden rounded-2xl border-border/70 shadow-card">
            <div className="flex flex-col sm:flex-row">
              <div className="sm:w-1/2">
                <MapaOperacional compacto className="rounded-none border-0 shadow-none" pontos={[c]} />
              </div>
              <dl className="flex flex-1 flex-col gap-3 p-5 text-sm">
                <Info rotulo="Coletado em" valor={dataHora(c.timestamp)} />
                <Info rotulo="GPS do caminhão" valor={`${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`} mono />
                <Info rotulo="Placa" valor={c.placa_veiculo ?? "—"} mono />
                <Info rotulo="Equipe" valor={`${c.equipes?.codigo} · ${c.equipes?.regiao}`} />
                {c.observacoes && <Info rotulo="Observações" valor={c.observacoes} />}
              </dl>
            </div>
          </Card>

          {c.pesagens && (
            <Card className="rounded-2xl border-border/70 p-5 shadow-card">
              <div className="flex items-center gap-2">
                <Scale className="size-4 text-ocean" />
                <h2 className="font-semibold">Pesagem</h2>
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
                <div>
                  <p className="eyebrow">Peso líquido</p>
                  <p className="text-3xl font-extrabold tracking-tight text-primary">{kg(c.pesagens.peso_liquido)}</p>
                </div>
                <div>
                  <p className="eyebrow">Bruto</p>
                  <p className="text-lg font-semibold">{kg(c.pesagens.peso_bruto)}</p>
                </div>
                <div>
                  <p className="eyebrow">Tara</p>
                  <p className="text-lg font-semibold text-muted-foreground">{kg(c.pesagens.tara)}</p>
                </div>
              </div>
            </Card>
          )}

          {c.triagem && (
            <Card className="rounded-2xl border-border/70 p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Factory className="size-4 text-primary" />
                  <h2 className="font-semibold">Triagem · {c.triagem.unidade}</h2>
                </div>
                <span className="rounded-full bg-primary-soft px-3 py-1 text-sm font-bold text-primary">
                  {eficienciaReciclagem(c.triagem).toLocaleString("pt-BR")}% recuperado
                </span>
              </div>
              <div className="mt-4">
                <ComposicaoBar composicao={c.triagem} legenda />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {MATERIAIS.map((m) => (
                  <span key={m.key} className="rounded-lg bg-muted px-2.5 py-1 text-xs">
                    {m.label}: <b>{kg(c.triagem?.[m.key])}</b>
                  </span>
                ))}
              </div>
            </Card>
          )}

          {c.destinacao && (
            <Card className="rounded-2xl border-border/70 p-5 shadow-card">
              <div className="flex items-center gap-2">
                <FileCheck2 className="size-4 text-primary" />
                <h2 className="font-semibold">Destinação final</h2>
              </div>
              <p className="mt-3 text-lg font-semibold">{c.destinacao.entidade_recebedora}</p>
              <p className="text-sm text-muted-foreground">
                {TIPOS_DESTINACAO[c.destinacao.tipo_destinacao as TipoDestinacao]} · {dataHora(c.destinacao.created_at)}
              </p>
              {c.destinacao.comprovante_url && urls.data?.[c.destinacao.comprovante_url] && (
                <a href={urls.data[c.destinacao.comprovante_url]} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline">
                  Abrir comprovante
                </a>
              )}
            </Card>
          )}

          {caminhos.length > 0 && (
            <Card className="rounded-2xl border-border/70 p-5 shadow-card">
              <h2 className="font-semibold">Evidências fotográficas</h2>
              {urls.isLoading ? (
                <div className="mt-3 flex gap-3">
                  {caminhos.map((p) => <Skeleton key={p} className="size-24 rounded-xl" />)}
                </div>
              ) : (
                <div className="scrollbar-none mt-3 flex gap-3 overflow-x-auto">
                  {caminhos.map((p) =>
                    urls.data?.[p] ? (
                      <a key={p} href={urls.data[p]} target="_blank" rel="noreferrer" className="shrink-0">
                        <img src={urls.data[p]} alt="Evidência do registro" loading="lazy" className="size-24 rounded-xl border object-cover" />
                      </a>
                    ) : null,
                  )}
                </div>
              )}
            </Card>
          )}
        </div>

        <Card className="rounded-2xl border-0 bg-sidebar p-5 text-sidebar-foreground shadow-card lg:flex-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-sidebar-primary" />
            <h2 className="font-semibold text-sidebar-accent-foreground">Trilha de auditoria</h2>
          </div>
          <p className="mt-1 text-xs text-sidebar-muted">Blocos encadeados por hash SHA-256 — imutáveis.</p>
          {blocos.isLoading ? (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 bg-sidebar-accent" />)}
            </div>
          ) : (
            <ol className="mt-4 space-y-0">
              {(blocos.data ?? []).map((b, i, arr) => (
                <li key={b.bloco} className="animate-block-in relative pl-6" style={{ animationDelay: `${i * 60}ms` }}>
                  <span className="absolute left-0 top-1.5 size-3 rounded-sm bg-sidebar-primary" />
                  {i < arr.length - 1 && <span className="absolute bottom-0 left-[5px] top-5 w-0.5 bg-sidebar-border" />}
                  <div className="pb-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-sidebar-accent-foreground">{EVENTO_LABEL[b.evento] ?? b.evento}</p>
                      <span className="hash text-sidebar-primary">#{b.bloco}</span>
                    </div>
                    <p className="text-[11px] text-sidebar-muted">{dataHora(b.created_at)}</p>
                    <p className="hash mt-1 text-sidebar-muted" title={b.hash}>
                      {hashCurto(b.hash)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <Link to="/auditoria" className="mt-1 inline-flex text-sm font-semibold text-sidebar-primary hover:underline">
            Ver cadeia completa
          </Link>
        </Card>
      </div>

      <ThumbBar>
        {c.status === "em_coleta" && (
          <Button size="xl" variant="cta" onClick={() => transporte.mutate()} disabled={transporte.isPending}>
            {transporte.isPending ? <Loader2 className="animate-spin" /> : <Truck />} Iniciar Transporte
          </Button>
        )}
        {c.status === "em_transito" && (
          <Button size="xl" variant="cta" onClick={() => setTriagemAberta(true)}>
            <Factory /> Registrar Triagem
          </Button>
        )}
        {c.status === "triado" && (
          <Button size="xl" variant="cta" onClick={() => setDestinoAberto(true)}>
            <FileCheck2 /> Finalizar Destinação
          </Button>
        )}
        {ordem === 3 && (
          <Button asChild size="xl" variant="ocean">
            <Link to="/auditoria">
              <ShieldCheck /> Ver na Auditoria
            </Link>
          </Button>
        )}
      </ThumbBar>

      <TriagemDrawer coleta={c} aberto={triagemAberta} onFechar={() => setTriagemAberta(false)} />
      <DestinacaoDrawer coleta={c} aberto={destinoAberto} onFechar={() => setDestinoAberto(false)} />
    </div>
  );
}

function Info({ rotulo, valor, mono }: { rotulo: string; valor: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("font-semibold", mono && "hash text-sm")}>{valor}</dd>
    </div>
  );
}

function TriagemDrawer({ coleta, aberto, onFechar }: { coleta: Coleta; aberto: boolean; onFechar: () => void }) {
  const qc = useQueryClient();
  const [unidade, setUnidade] = useState<string>(UNIDADES_TRIAGEM[0]);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [foto, setFoto] = useState<string | null>(null);
  const num = (k: string) => Number((valores[k] ?? "").replace(",", ".")) || 0;
  const comp = Object.fromEntries(MATERIAIS.map((m) => [m.key, num(m.key)])) as Composicao;
  const total = MATERIAIS.reduce((s, m) => s + comp[m.key], 0);
  const liquido = Number(coleta.pesagens?.peso_liquido ?? 0);
  const diferenca = liquido ? ((total - liquido) / liquido) * 100 : 0;

  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("triagem").insert({ coleta_id: coleta.id, unidade, ...comp, foto_path: foto });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      notificarSucesso("Triagem registrada com sucesso!", `${eficienciaReciclagem(comp)}% de material recuperado.`);
      onFechar();
    },
    onError: notificarFalha,
  });

  return (
    <Drawer open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DrawerContent className="max-h-[92vh]">
        <div className="mx-auto w-full max-w-xl overflow-y-auto px-4 pb-6">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle>Registrar triagem</DrawerTitle>
            <DrawerDescription>Peso de cada fração separada (kg). Peso líquido recebido: {kg(liquido)}.</DrawerDescription>
          </DrawerHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unidade-triagem">Unidade de triagem</Label>
              <Select value={unidade} onValueChange={setUnidade}>
                <SelectTrigger id="unidade-triagem" className="h-12 text-left">
                  <SelectValue placeholder="Selecione a unidade" />
                </SelectTrigger>
                <SelectContent className="z-[60] max-h-72 w-[var(--radix-select-trigger-width)]">
                  {UNIDADES_TRIAGEM.map((u) => (
                    <SelectItem key={u} value={u} className="whitespace-normal py-2">
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap gap-3">
              {MATERIAIS.map((m) => (
                <div key={m.key} className="basis-[calc(50%-0.375rem)] space-y-1.5 sm:basis-[calc(33.33%-0.5rem)]">
                  <Label htmlFor={m.key} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: m.cor }} /> {m.label}
                  </Label>
                  <Input id={m.key} inputMode="decimal" placeholder="0" value={valores[m.key] ?? ""} onChange={(e) => setValores({ ...valores, [m.key]: e.target.value })} className="h-12 text-base font-semibold" />
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-muted p-4">
              <div className="flex items-center justify-between text-sm">
                <span>Total triado: <b>{kg(total)}</b></span>
                <span className="font-bold text-primary">{eficienciaReciclagem(comp)}% recuperado</span>
              </div>
              <div className="mt-3">
                <ComposicaoBar composicao={comp} />
              </div>
              {total > 0 && Math.abs(diferenca) > 10 && (
                <p className="mt-2 text-xs text-status-coleta">Atenção: diferença de {diferenca.toFixed(0)}% em relação ao peso líquido.</p>
              )}
            </div>
            <FotoUpload rotulo="Foto da triagem" pasta="triagem" valor={foto} onChange={setFoto} />
            <Button size="xl" variant="cta" className="w-full" disabled={total <= 0 || salvar.isPending} onClick={() => salvar.mutate()}>
              {salvar.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Validar triagem
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function DestinacaoDrawer({ coleta, aberto, onFechar }: { coleta: Coleta; aberto: boolean; onFechar: () => void }) {
  const qc = useQueryClient();
  const [siglaCooperativa, setSiglaCooperativa] = useState("");
  const [entidade, setEntidade] = useState("");
  const [tipo, setTipo] = useState<TipoDestinacao>("cooperativa");
  const [comprovante, setComprovante] = useState<string | null>(null);

  const cooperativaSelecionada = cooperativaPorSigla(siglaCooperativa);
  const entidadeFinal = tipo === "cooperativa" ? (entidadeCooperativa(siglaCooperativa) ?? "") : entidade.trim();

  function mudarTipo(novo: TipoDestinacao) {
    setTipo(novo);
    if (novo === "cooperativa") setEntidade("");
    else setSiglaCooperativa("");
  }

  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("destinacao")
        .insert({ coleta_id: coleta.id, entidade_recebedora: entidadeFinal, tipo_destinacao: tipo, comprovante_url: comprovante });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar(qc);
      notificarSucesso("Destinação finalizada com sucesso!", `Manifesto ${coleta.codigo} concluído e selado.`);
      onFechar();
    },
    onError: notificarFalha,
  });

  return (
    <Drawer open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DrawerContent className="max-h-[92vh]">
        <div className="mx-auto w-full max-w-xl overflow-y-auto px-4 pb-6">
          <DrawerHeader className="px-0 text-left">
            <DrawerTitle>Finalizar destinação</DrawerTitle>
            <DrawerDescription>Informe quem recebeu o material e anexe o comprovante.</DrawerDescription>
          </DrawerHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TIPOS_DESTINACAO) as TipoDestinacao[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => mudarTipo(t)}
                  className={cn("rounded-xl border px-3 py-2.5 text-sm font-medium", tipo === t ? "border-primary bg-primary-soft text-primary ring-2 ring-primary/20" : "bg-card")}
                >
                  <Package className="mr-1.5 inline size-3.5" />
                  {TIPOS_DESTINACAO[t]}
                </button>
              ))}
            </div>
            {tipo === "cooperativa" ? (
              <div className="space-y-2">
                <Label htmlFor="cooperativa-slu">Cooperativa contratada pelo SLU/DF</Label>
                <Select value={siglaCooperativa} onValueChange={setSiglaCooperativa}>
                  <SelectTrigger id="cooperativa-slu" className="h-12 text-left">
                    <SelectValue placeholder="Selecione a cooperativa" />
                  </SelectTrigger>
                <SelectContent className="z-[60] max-h-72 w-[var(--radix-select-trigger-width)]">
                    {COOPERATIVAS_SLU.map((c) => (
                    <SelectItem key={c.sigla} value={c.sigla} className="whitespace-normal py-2 leading-snug">
                        <span className="font-semibold">{c.sigla}</span> — {c.nome} ({c.unidade})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {cooperativaSelecionada && (
                  <div className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">{cooperativaSelecionada.sigla} — {cooperativaSelecionada.nome}</p>
                    <p className="mt-0.5">Unidade: {cooperativaSelecionada.unidade}</p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Fonte:{" "}
                  <a href={FONTES_SLU.cooperativas} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
                    Lista oficial de cooperativas do SLU (21/09/2026)
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="entidade">Entidade recebedora</Label>
                <Input
                  id="entidade"
                  value={entidade}
                  onChange={(e) => setEntidade(e.target.value)}
                  className="h-12"
                  placeholder="Nome da indústria, usina ou aterro"
                />
              </div>
            )}
            <FotoUpload rotulo="Comprovante de entrega" pasta="comprovantes" aceita="image/*,application/pdf" valor={comprovante} onChange={setComprovante} />
            <Button size="xl" variant="cta" className="w-full" disabled={!entidadeFinal || salvar.isPending} onClick={() => salvar.mutate()}>
              {salvar.isPending ? <Loader2 className="animate-spin" /> : <FileCheck2 />} Finalizar Destinação
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
