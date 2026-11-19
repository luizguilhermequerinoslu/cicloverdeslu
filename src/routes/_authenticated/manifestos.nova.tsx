import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Blocks,
  ClipboardCheck,
  Crosshair,
  Loader2,
  Package,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Stepper, type StepperStep } from "@/components/ui/stepper";
import { Textarea } from "@/components/ui/textarea";
import { FotoUpload } from "@/components/slu/foto-upload";
import { MapaOperacional } from "@/components/slu/mapa-operacional";
import { ThumbBar } from "@/components/slu/thumb-bar";
import { supabase } from "@/integrations/supabase/client";
import { TIPOS_RESIDUO, calcularPesoLiquido, kg, type TipoResiduo } from "@/lib/dominio";
import { notificarFalha, notificarSucesso } from "@/lib/notify";
import { equipesQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/manifestos/nova")({
  head: () => ({
    meta: [
      { title: "Iniciar Coleta — CicloVerde SLU" },
      { name: "description", content: "Registro guiado de coleta: equipe, GPS do caminhão, tipo de resíduo e pesagem." },
      { property: "og:title", content: "Iniciar Coleta — CicloVerde SLU" },
      { property: "og:description", content: "Registro guiado de coleta: equipe, GPS do caminhão, tipo de resíduo e pesagem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovaColeta,
});

const PASSOS: StepperStep[] = [
  { id: "equipe", title: "Equipe", description: "Identificação", icon: Users },
  { id: "gps", title: "GPS do caminhão", description: "Localização", icon: Crosshair },
  { id: "residuo", title: "Tipo de resíduo", description: "Classificação", icon: Package },
  { id: "pesagem", title: "Pesagem", description: "Bruto e tara", icon: Scale },
  { id: "revisao", title: "Revisão", description: "Validar", icon: ClipboardCheck },
];

const TARAS = [
  { rotulo: "Compactador 15 m³", valor: 7200 },
  { rotulo: "Compactador 19 m³", valor: 8900 },
  { rotulo: "Basculante", valor: 9800 },
];

interface Resultado {
  id: string;
  codigo: string;
  bloco: number;
  hash: string;
  hash_anterior: string;
}

function NovaColeta() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const equipes = useQuery(equipesQuery());
  const [passo, setPasso] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [gpsCarregando, setGpsCarregando] = useState(false);
  const [precisao, setPrecisao] = useState<number | null>(null);

  const [f, setF] = useState({
    equipeId: "",
    fotoEquipe: null as string | null,
    latitude: "",
    longitude: "",
    localizacao: "",
    placa: "",
    fotoGps: null as string | null,
    tipo: "" as TipoResiduo | "",
    fotoResiduo: null as string | null,
    observacoes: "",
    bruto: "",
    tara: "",
    fotoPesagem: null as string | null,
  });
  const up = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const lat = Number(f.latitude.replace(",", "."));
  const lng = Number(f.longitude.replace(",", "."));
  const gpsValido = f.latitude !== "" && f.longitude !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const pesagem = calcularPesoLiquido(Number(f.bruto.replace(",", ".")), f.tara === "" ? NaN : Number(f.tara.replace(",", ".")));

  const completos = [
    !!f.equipeId,
    gpsValido && f.placa.trim().length > 0 && f.localizacao.trim().length > 0,
    !!f.tipo,
    pesagem.liquido !== null,
  ];
  const tudoValido = completos.every(Boolean);
  const stepperDone = [...completos, false];

  function capturarGps() {
    if (!navigator.geolocation) {
      notificarFalha(new Error("GPS indisponível neste dispositivo. Digite as coordenadas."));
      return;
    }
    setGpsCarregando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        up("latitude", pos.coords.latitude.toFixed(6));
        up("longitude", pos.coords.longitude.toFixed(6));
        setPrecisao(Math.round(pos.coords.accuracy));
        setGpsCarregando(false);
      },
      (err) => {
        setGpsCarregando(false);
        notificarFalha(new Error(err.code === 1 ? "Permissão de localização negada. Digite as coordenadas." : "Não foi possível obter o GPS. Digite as coordenadas."));
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const validar = useMutation({
    mutationFn: async () => {
      const fotos = [
        f.fotoEquipe && { etapa: "equipe", path: f.fotoEquipe },
        f.fotoGps && { etapa: "gps", path: f.fotoGps },
        f.fotoResiduo && { etapa: "residuo", path: f.fotoResiduo },
      ].filter(Boolean);
      const { data, error } = await supabase.rpc("registrar_coleta", {
        p_equipe_id: f.equipeId,
        p_localizacao: f.localizacao.trim(),
        p_latitude: lat,
        p_longitude: lng,
        p_tipo_residuo: f.tipo,
        p_placa: f.placa.trim().toUpperCase(),
        p_fotos: fotos,
        p_peso_bruto: Number(f.bruto.replace(",", ".")),
        p_tara: Number(f.tara.replace(",", ".")),
        p_foto_pesagem: f.fotoPesagem ?? (null as unknown as string),
        p_observacoes: f.observacoes.trim() || (null as unknown as string),
      });
      if (error) throw error;
      return data as unknown as Resultado;
    },
    onSuccess: (r) => {
      setResultado(r);
      queryClient.invalidateQueries({ queryKey: ["coletas"] });
      queryClient.invalidateQueries({ queryKey: ["metricas"] });
      queryClient.invalidateQueries({ queryKey: ["auditoria"] });
      notificarSucesso("Registro de pesagem validado com sucesso!", `Manifesto ${r.codigo} selado no bloco #${r.bloco}.`);
    },
    onError: notificarFalha,
  });

  const equipeSel = equipes.data?.find((e) => e.id === f.equipeId);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="rounded-full">
          <Link to="/manifestos" aria-label="Voltar">
            <ArrowLeft />
          </Link>
        </Button>
        <div>
          <p className="eyebrow">Novo manifesto</p>
          <h1 className="text-2xl font-bold tracking-tight">Iniciar Coleta</h1>
        </div>
      </div>

      <Card className="rounded-2xl border-border/70 p-4 shadow-card md:p-5">
        <Stepper steps={PASSOS} current={passo} completed={stepperDone} onStepClick={setPasso} />
        <p className="mt-3 text-center text-sm font-semibold md:hidden">
          Etapa {passo + 1} de {PASSOS.length} · {PASSOS[passo]?.title}
        </p>
      </Card>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card className="animate-block-in rounded-2xl border-border/70 p-5 shadow-card lg:flex-[1.6]" key={passo}>
          {passo === 0 && (
            <div className="space-y-5">
              <Titulo icon={Users} titulo="Identificação da equipe" texto="Selecione a equipe responsável por esta coleta." />
              {equipes.isLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {equipes.data?.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => up("equipeId", e.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all",
                        f.equipeId === e.id ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-border bg-card hover:bg-muted",
                      )}
                    >
                      <span className={cn("hash rounded-lg px-2 py-1 font-semibold", f.equipeId === e.id ? "bg-primary text-primary-foreground" : "bg-muted")}>{e.codigo}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{e.nome}</span>
                        <span className="block text-xs text-muted-foreground">{e.regiao}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <FotoUpload rotulo="Foto da equipe (opcional)" pasta="equipe" valor={f.fotoEquipe} onChange={(v) => up("fotoEquipe", v)} />
            </div>
          )}

          {passo === 1 && (
            <div className="space-y-5">
              <Titulo icon={Crosshair} titulo="GPS do caminhão" texto="Capture a posição atual do veículo no ponto de coleta." />
              <Button type="button" size="xl" variant="ocean" className="w-full" onClick={capturarGps} disabled={gpsCarregando}>
                {gpsCarregando ? <Loader2 className="animate-spin" /> : <Crosshair />}
                {gpsValido ? "Recapturar GPS" : "Capturar GPS do caminhão"}
              </Button>
              <div className="flex gap-3">
                <Campo id="lat" rotulo="Latitude">
                  <Input id="lat" inputMode="decimal" placeholder="-15.7939" value={f.latitude} onChange={(e) => up("latitude", e.target.value)} className="hash h-12 text-sm" />
                </Campo>
                <Campo id="lng" rotulo="Longitude">
                  <Input id="lng" inputMode="decimal" placeholder="-47.8828" value={f.longitude} onChange={(e) => up("longitude", e.target.value)} className="hash h-12 text-sm" />
                </Campo>
              </div>
              {precisao !== null && <p className="text-xs text-ocean">Precisão aproximada: {precisao} m</p>}
              {gpsValido && (
                <MapaOperacional
                  compacto
                  pontos={[{ id: "novo", codigo: "Novo ponto", latitude: lat, longitude: lng, status: "em_coleta", localizacao: f.localizacao, tipo_residuo: f.tipo || "misto", timestamp: new Date().toISOString() }]}
                />
              )}
              <div className="flex flex-col gap-3 sm:flex-row">
                <Campo id="local" rotulo="Referência do local" className="sm:flex-[2]">
                  <Input id="local" placeholder="Ex.: SQS 308 — Asa Sul" value={f.localizacao} onChange={(e) => up("localizacao", e.target.value)} className="h-12" />
                </Campo>
                <Campo id="placa" rotulo="Placa do caminhão">
                  <Input id="placa" placeholder="ABC-1D23" value={f.placa} onChange={(e) => up("placa", e.target.value.toUpperCase())} className="hash h-12 text-sm uppercase" />
                </Campo>
              </div>
              <FotoUpload rotulo="Foto do caminhão no local" pasta="gps" valor={f.fotoGps} onChange={(v) => up("fotoGps", v)} />
            </div>
          )}

          {passo === 2 && (
            <div className="space-y-5">
              <Titulo icon={Package} titulo="Tipo de resíduo" texto="Classifique o material recolhido." />
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {(Object.keys(TIPOS_RESIDUO) as TipoResiduo[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => up("tipo", t)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-all sm:basis-[calc(50%-0.25rem)]",
                      f.tipo === t ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-border bg-card hover:bg-muted",
                    )}
                  >
                    <span className="block font-semibold">{TIPOS_RESIDUO[t].label}</span>
                    <span className="block text-xs text-muted-foreground">{TIPOS_RESIDUO[t].descricao}</span>
                  </button>
                ))}
              </div>
              <Campo id="obs" rotulo="Observações (opcional)">
                <Textarea id="obs" rows={3} value={f.observacoes} onChange={(e) => up("observacoes", e.target.value)} placeholder="Ex.: contêiner danificado, material molhado…" />
              </Campo>
              <FotoUpload rotulo="Foto do resíduo" pasta="residuo" valor={f.fotoResiduo} onChange={(v) => up("fotoResiduo", v)} />
            </div>
          )}

          {passo === 3 && (
            <div className="space-y-5">
              <Titulo icon={Scale} titulo="Pesagem" texto="Informe o peso bruto da balança e a tara do veículo." />
              <div className="flex gap-3">
                <Campo id="bruto" rotulo="Peso Bruto (kg)">
                  <Input id="bruto" inputMode="decimal" placeholder="0" value={f.bruto} onChange={(e) => up("bruto", e.target.value)} className="h-14 text-xl font-bold" />
                </Campo>
                <Campo id="tara" rotulo="Tara (kg)">
                  <Input id="tara" inputMode="decimal" placeholder="0" value={f.tara} onChange={(e) => up("tara", e.target.value)} className="h-14 text-xl font-bold" />
                </Campo>
              </div>
              <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1">
                {TARAS.map((t) => (
                  <button
                    key={t.rotulo}
                    type="button"
                    onClick={() => up("tara", String(t.valor))}
                    className="shrink-0 rounded-full border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    {t.rotulo} · {kg(t.valor)}
                  </button>
                ))}
              </div>

              <div
                className={cn(
                  "rounded-2xl border-2 p-5 transition-colors",
                  pesagem.liquido !== null ? "border-primary/30 bg-primary-soft" : pesagem.erro && f.bruto && f.tara ? "border-destructive/30 bg-destructive/5" : "border-dashed border-border bg-muted/40",
                )}
                aria-live="polite"
              >
                <p className="eyebrow">Peso Líquido</p>
                <p className={cn("mt-1 text-4xl font-extrabold tracking-tight", pesagem.liquido !== null ? "text-primary" : "text-muted-foreground")}>
                  {pesagem.liquido !== null ? kg(pesagem.liquido) : "— kg"}
                </p>
                {pesagem.liquido !== null ? (
                  <>
                    <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-card">
                      <span className="bg-chart-6/50" style={{ width: `${pesagem.proporcaoTara * 100}%` }} />
                      <span className="bg-primary" style={{ width: `${(1 - pesagem.proporcaoTara) * 100}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                      <span>Tara {Math.round(pesagem.proporcaoTara * 100)}%</span>
                      <span className="font-semibold text-primary">Carga {Math.round((1 - pesagem.proporcaoTara) * 100)}%</span>
                    </div>
                  </>
                ) : (
                  <p className={cn("mt-2 text-sm", f.bruto && f.tara ? "text-destructive" : "text-muted-foreground")}>{pesagem.erro}</p>
                )}
              </div>
              <FotoUpload rotulo="Foto do ticket da balança" pasta="pesagem" valor={f.fotoPesagem} onChange={(v) => up("fotoPesagem", v)} />
            </div>
          )}

          {passo === 4 && (
            <div className="space-y-5">
              <Titulo icon={ClipboardCheck} titulo="Revisão do registro" texto="Confira os dados. Após validar, o registro é selado e não pode ser alterado." />
              <dl className="divide-y rounded-xl border">
                <Linha rotulo="Equipe" valor={equipeSel ? `${equipeSel.codigo} · ${equipeSel.nome}` : "—"} ok={!!completos[0]} onEditar={() => setPasso(0)} />
                <Linha rotulo="Local" valor={f.localizacao || "—"} ok={!!completos[1]} onEditar={() => setPasso(1)} />
                <Linha rotulo="GPS / Placa" valor={gpsValido ? `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${f.placa}` : "—"} ok={!!completos[1]} onEditar={() => setPasso(1)} />
                <Linha rotulo="Resíduo" valor={f.tipo ? TIPOS_RESIDUO[f.tipo].label : "—"} ok={!!completos[2]} onEditar={() => setPasso(2)} />
                <Linha rotulo="Peso líquido" valor={pesagem.liquido !== null ? kg(pesagem.liquido) : "—"} ok={!!completos[3]} onEditar={() => setPasso(3)} />
                <Linha rotulo="Fotos" valor={`${[f.fotoEquipe, f.fotoGps, f.fotoResiduo, f.fotoPesagem].filter(Boolean).length} anexadas`} ok onEditar={() => setPasso(0)} />
              </dl>
            </div>
          )}
        </Card>

        <aside className="hidden rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-card lg:block lg:flex-1">
          <Blocks className="size-6 text-sidebar-primary" />
          <h3 className="mt-3 font-semibold text-sidebar-accent-foreground">Como a validação funciona</h3>
          <ol className="mt-3 space-y-3 text-sm text-sidebar-muted">
            <li>1. Coleta e pesagem são gravadas juntas, em uma única operação.</li>
            <li>2. Cada registro gera um bloco com hash SHA-256 ligado ao bloco anterior.</li>
            <li>3. Qualquer alteração posterior quebraria a cadeia — e é bloqueada.</li>
          </ol>
        </aside>
      </div>

      <ThumbBar>
        <Button variant="outline" size="xl" className="!flex-none px-4" onClick={() => setPasso((p) => Math.max(0, p - 1))} disabled={passo === 0} aria-label="Etapa anterior">
          <ArrowLeft />
        </Button>
        {passo < 4 &&
          (tudoValido ? (
            <Button variant="outline" size="xl" className="!flex-none px-4" onClick={() => setPasso((p) => p + 1)} aria-label="Próxima etapa">
              <ArrowRight />
            </Button>
          ) : (
            <Button size="xl" onClick={() => setPasso((p) => p + 1)} disabled={!completos[passo]}>
              Próxima <ArrowRight />
            </Button>
          ))}
        {(passo === 4 || tudoValido) && (
          <Button variant="cta" size="xl" onClick={() => validar.mutate()} disabled={!tudoValido || validar.isPending}>
            {validar.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
            Validar Registro
          </Button>
        )}
      </ThumbBar>

      <Dialog open={!!resultado} onOpenChange={(o) => !o && resultado && navigate({ to: "/manifestos/$id", params: { id: resultado.id } })}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-ocean-soft text-ocean">
              <ShieldCheck className="size-6" />
            </span>
            <DialogTitle>Registro selado na cadeia</DialogTitle>
            <DialogDescription>Manifesto {resultado?.codigo} validado e gravado de forma imutável.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 rounded-xl bg-sidebar p-4 text-sidebar-foreground">
            <p className="text-xs uppercase tracking-widest text-sidebar-muted">Bloco #{resultado?.bloco}</p>
            <div>
              <p className="text-[11px] text-sidebar-muted">Hash anterior</p>
              <p className="hash text-sidebar-muted">{resultado?.hash_anterior}</p>
            </div>
            <div>
              <p className="text-[11px] text-sidebar-muted">Hash do bloco</p>
              <p className="hash text-sidebar-primary">{resultado?.hash}</p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="xl" variant="cta" className="sm:flex-1" onClick={() => resultado && navigate({ to: "/manifestos/$id", params: { id: resultado.id } })}>
              Ver manifesto
            </Button>
            <Button size="xl" variant="outline" className="sm:flex-1" onClick={() => window.location.reload()}>
              Nova coleta
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Titulo({ icon: Icon, titulo, texto }: { icon: typeof Users; titulo: string; texto: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-5" />
      </span>
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{texto}</p>
      </div>
    </div>
  );
}

function Campo({ id, rotulo, children, className }: { id: string; rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex-1 space-y-1.5", className)}>
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
    </div>
  );
}

function Linha({ rotulo, valor, ok, onEditar }: { rotulo: string; valor: string; ok: boolean; onEditar: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{rotulo}</dt>
        <dd className={cn("truncate text-sm font-semibold", !ok && "text-destructive")}>{valor}</dd>
      </div>
      <button type="button" onClick={onEditar} className="shrink-0 text-xs font-semibold text-primary hover:underline">
        Editar
      </button>
    </div>
  );
}
