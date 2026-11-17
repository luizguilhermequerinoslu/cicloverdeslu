import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MapPin, Radio, X } from "lucide-react";

import { StatusBadge } from "@/components/slu/status-badge";
import { STATUS, STATUS_ORDEM, TIPOS_RESIDUO, dataHora, type StatusColeta, type TipoResiduo } from "@/lib/dominio";
import { cn } from "@/lib/utils";

export interface PontoMapa {
  id: string;
  codigo: string;
  latitude: number;
  longitude: number;
  status: StatusColeta;
  localizacao: string;
  tipo_residuo: string;
  timestamp: string;
}

// Recorte geográfico do Distrito Federal usado no mapa esquemático.
const LIMITES = { oeste: -48.14, leste: -47.76, norte: -15.62, sul: -15.92 };
const W = 1600;
const H = 1100;

export function projetar(lat: number, lng: number) {
  const x = ((lng - LIMITES.oeste) / (LIMITES.leste - LIMITES.oeste)) * 100;
  const y = ((LIMITES.norte - lat) / (LIMITES.norte - LIMITES.sul)) * 100;
  return { x: Math.min(97, Math.max(3, x)), y: Math.min(95, Math.max(5, y)) };
}

const PIN_COR: Record<StatusColeta, string> = {
  em_coleta: "text-status-coleta",
  em_transito: "text-status-transito",
  triado: "text-status-triado",
  destinado: "text-status-destinado",
};
const PULSO_COR: Record<StatusColeta, string> = {
  em_coleta: "bg-status-coleta",
  em_transito: "bg-status-transito",
  triado: "bg-status-triado",
  destinado: "bg-status-destinado",
};

const REGIOES = [
  { nome: "Plano Piloto", x: 1040, y: 560 },
  { nome: "Ceilândia", x: 150, y: 690 },
  { nome: "Taguatinga", x: 360, y: 840 },
  { nome: "Samambaia", x: 230, y: 1010 },
  { nome: "Águas Claras", x: 500, y: 880 },
  { nome: "Guará", x: 690, y: 820 },
  { nome: "Estrutural", x: 600, y: 560 },
  { nome: "Sobradinho", x: 1440, y: 80 },
  { nome: "Lago Paranoá", x: 1330, y: 640 },
];

interface MapaProps {
  pontos: PontoMapa[];
  className?: string;
  compacto?: boolean;
  filtroInicial?: StatusColeta[];
}

export function MapaOperacional({ pontos, className, compacto = false, filtroInicial }: MapaProps) {
  const [filtro, setFiltro] = useState<StatusColeta[]>(filtroInicial ?? STATUS_ORDEM);
  const [selecionado, setSelecionado] = useState<string | null>(null);

  const visiveis = useMemo(() => pontos.filter((p) => filtro.includes(p.status)), [pontos, filtro]);
  const sel = pontos.find((p) => p.id === selecionado) ?? null;
  const ativos = pontos.filter((p) => p.status === "em_coleta" || p.status === "em_transito").length;

  return (
    <div className={cn("relative overflow-hidden rounded-3xl border border-border/70 bg-map-land shadow-card", className)}>
      <div className={cn("relative w-full", compacto ? "aspect-[16/9]" : "aspect-[4/5] sm:aspect-[16/11]")}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <pattern id="grade" width="80" height="80" patternUnits="userSpaceOnUse">
              <path d="M 80 0 L 0 0 0 80" fill="none" stroke="var(--map-road)" strokeWidth="1" opacity="0.5" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#grade)" />
          {/* Parque Nacional e Parque da Cidade */}
          <path d="M640 180 C760 140 930 190 960 300 C985 390 900 470 790 470 C680 470 600 400 600 310 C600 250 610 200 640 180 Z" fill="var(--map-park)" />
          <path d="M930 690 C960 670 1010 680 1015 710 C1020 745 975 760 945 745 C920 732 912 705 930 690 Z" fill="var(--map-park)" />
          {/* Lago Paranoá */}
          <path
            d="M1150 380 C1210 360 1260 420 1250 480 C1300 470 1360 500 1350 560 C1400 560 1470 600 1460 660 C1450 720 1390 740 1350 720 C1340 780 1290 840 1230 830 C1180 820 1180 760 1200 720 C1160 700 1150 640 1180 600 C1140 570 1130 520 1160 490 C1120 460 1110 400 1150 380 Z"
            fill="var(--map-water)"
          />
          {/* Vias estruturais */}
          <g fill="none" stroke="var(--map-road)" strokeLinecap="round">
            <path d="M926 807 Q 1040 690 1083 638 Q 1110 520 1095 403" strokeWidth="18" />
            <path d="M884 605 L 1179 660" strokeWidth="16" />
            <path d="M884 640 Q 620 690 354 770 L 147 733" strokeWidth="12" />
            <path d="M1095 403 Q 1280 260 1469 117" strokeWidth="10" />
            <path d="M820 220 Q 800 600 840 1060" strokeWidth="10" />
            <path d="M354 770 Q 300 880 223 946" strokeWidth="8" />
            <path d="M600 600 L 820 610" strokeWidth="8" />
            <path d="M678 752 L 926 807" strokeWidth="8" />
            <path d="M476 803 L 600 600" strokeWidth="6" />
          </g>
          <g fill="var(--map-label)" fontFamily="Inter, sans-serif" fontSize="22" fontWeight="600" letterSpacing="3">
            {REGIOES.map((r) => (
              <text key={r.nome} x={r.x} y={r.y} textAnchor="middle">
                {r.nome.toUpperCase()}
              </text>
            ))}
          </g>
        </svg>

        {visiveis.map((p) => {
          const { x, y } = projetar(p.latitude, p.longitude);
          const ativo = p.status === "em_coleta" || p.status === "em_transito";
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelecionado(p.id === selecionado ? null : p.id)}
              className="absolute z-10 -translate-x-1/2 -translate-y-full transition-transform hover:scale-110"
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-label={`${p.codigo} — ${STATUS[p.status].label}`}
            >
              {ativo && (
                <span
                  className={cn("animate-pin-pulse absolute left-1/2 top-[85%] size-6 rounded-full", PULSO_COR[p.status])}
                  aria-hidden
                />
              )}
              <MapPin
                className={cn(
                  "relative size-8 drop-shadow-md",
                  PIN_COR[p.status],
                  selecionado === p.id && "size-10",
                )}
                fill="currentColor"
                stroke="var(--card)"
                strokeWidth={1.5}
              />
            </button>
          );
        })}

        {/* Indicador ao vivo */}
        {!compacto && (
        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-card/95 px-3 py-1.5 text-xs font-semibold shadow-card backdrop-blur">
          <Radio className="size-3.5 text-ocean" />
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-ocean opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-ocean" />
          </span>
          {ativos} pontos ativos agora
        </div>
        )}

        {sel && (
          <div className="animate-block-in absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-border/70 bg-card p-4 shadow-float sm:inset-x-auto sm:right-3 sm:w-80">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="hash text-muted-foreground">{sel.codigo}</p>
                <p className="mt-1 font-semibold">{TIPOS_RESIDUO[sel.tipo_residuo as TipoResiduo]?.label ?? sel.tipo_residuo}</p>
              </div>
              <button type="button" onClick={() => setSelecionado(null)} className="rounded-full p-1 text-muted-foreground hover:bg-muted" aria-label="Fechar">
                <X className="size-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{sel.localizacao}</p>
            <div className="mt-3 flex items-center justify-between">
              <StatusBadge status={sel.status} />
              <span className="text-xs text-muted-foreground">{dataHora(sel.timestamp)}</span>
            </div>
            <Link
              to="/manifestos/$id"
              params={{ id: sel.id }}
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              Abrir manifesto <ArrowUpRight className="size-4" />
            </Link>
          </div>
        )}
      </div>

      {!compacto && (
        <div className="scrollbar-none flex gap-2 overflow-x-auto border-t border-border/70 bg-card px-3 py-2.5">
          {STATUS_ORDEM.map((s) => {
            const on = filtro.includes(s);
            const n = pontos.filter((p) => p.status === s).length;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setFiltro(on ? filtro.filter((f) => f !== s) : [...filtro, s])}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  on ? "border-border bg-card text-foreground" : "border-transparent bg-muted text-muted-foreground line-through",
                )}
              >
                <MapPin className={cn("size-3.5", PIN_COR[s])} fill="currentColor" stroke="var(--card)" />
                {STATUS[s].label}
                <span className="text-muted-foreground">{n}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
