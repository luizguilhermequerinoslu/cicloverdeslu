import type { Database } from "@/integrations/supabase/types";

export type StatusColeta = Database["public"]["Enums"]["status_coleta"];

export const STATUS: Record<StatusColeta, { label: string; ordem: number; acao?: string }> = {
  em_coleta: { label: "Em Coleta", ordem: 0, acao: "Iniciar Transporte" },
  em_transito: { label: "Em Trânsito", ordem: 1, acao: "Registrar Triagem" },
  triado: { label: "Triado", ordem: 2, acao: "Finalizar Destinação" },
  destinado: { label: "Destinado", ordem: 3 },
};

export const STATUS_ORDEM: StatusColeta[] = ["em_coleta", "em_transito", "triado", "destinado"];

export const TIPOS_RESIDUO = {
  reciclavel_seco: { label: "Reciclável seco", descricao: "Papel, plástico, vidro e metal" },
  organico: { label: "Orgânico", descricao: "Restos de alimentos e poda" },
  volumoso: { label: "Volumoso", descricao: "Móveis, colchões, eletrodomésticos" },
  rcc: { label: "Entulho (RCC)", descricao: "Resíduos de construção civil" },
  misto: { label: "Misto", descricao: "Coleta convencional sem separação" },
} as const;
export type TipoResiduo = keyof typeof TIPOS_RESIDUO;

export const UNIDADES_TRIAGEM = [
  "Complexo Integrado de Reciclagem (CIR) – SCIA/Estrutural",
  "IRR P Sul – Ceilândia",
  "UTMB Asa Sul",
  "UTMB P Sul – Ceilândia",
  "IRR Brazlândia",
  "Galpões das cooperativas – Santa Maria",
  "Galpões das cooperativas – São Sebastião",
  "Galpões das cooperativas – SIA",
  "Galpões das cooperativas – Sobradinho",
  "Galpões das cooperativas – Varjão",
  "Galpões das cooperativas – Paranoá",
  "Galpões das cooperativas – Ceilândia QNM 28",
  "Galpões das cooperativas – SCIA Qd. 9",
  "Galpões das cooperativas – SAAN",
] as const;

export const TIPOS_DESTINACAO = {
  cooperativa: "Cooperativa de catadores",
  reciclagem: "Indústria de reciclagem",
  compostagem: "Compostagem",
  aterro: "Aterro sanitário",
} as const;
export type TipoDestinacao = keyof typeof TIPOS_DESTINACAO;

export const MATERIAIS = [
  { key: "papel", label: "Papel", cor: "var(--chart-1)" },
  { key: "plastico", label: "Plástico", cor: "var(--chart-2)" },
  { key: "vidro", label: "Vidro", cor: "var(--chart-4)" },
  { key: "metal", label: "Metal", cor: "var(--chart-5)" },
  { key: "organicos", label: "Orgânicos", cor: "var(--chart-3)" },
  { key: "rejeito", label: "Rejeito", cor: "var(--chart-6)" },
] as const;
export type Material = (typeof MATERIAIS)[number]["key"];
export type Composicao = Record<Material, number>;

/** Materiais que geram incentivo ambiental (rejeito não gera). */
export const MATERIAIS_INCENTIVADOS = ["papel", "plastico", "vidro", "metal", "organicos"] as const;
export type MaterialIncentivado = (typeof MATERIAIS_INCENTIVADOS)[number];

/** Valor de incentivo ambiental por tonelada recuperada (R$/t), definido pelos administradores. */
export type TabelaIncentivos = Partial<Record<Material, number>>;

/** Variação percentual entre o valor anterior e o novo (null quando o anterior é zero). */
export function variacaoPercentual(anterior: number, novo: number) {
  if (!Number.isFinite(anterior) || anterior === 0) return null;
  return round2(((novo - anterior) / anterior) * 100);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface ResultadoPesagem {
  liquido: number | null;
  erro: string | null;
  /** Fração da tara sobre o peso bruto (0–1), útil para a barra visual. */
  proporcaoTara: number;
}

export function calcularPesoLiquido(bruto: number, tara: number): ResultadoPesagem {
  if (!Number.isFinite(bruto) || bruto <= 0) {
    return { liquido: null, erro: "Informe o peso bruto", proporcaoTara: 0 };
  }
  if (!Number.isFinite(tara) || tara < 0) {
    return { liquido: null, erro: "Informe a tara do veículo", proporcaoTara: 0 };
  }
  if (tara >= bruto) {
    return { liquido: null, erro: "A tara deve ser menor que o peso bruto", proporcaoTara: 1 };
  }
  return { liquido: round2(bruto - tara), erro: null, proporcaoTara: tara / bruto };
}

export function calcularIncentivos(materiais: Partial<Composicao>, tabela: TabelaIncentivos) {
  const porMaterial = MATERIAIS.filter((m) => m.key !== "rejeito").map((m) => {
    const kg = Number(materiais[m.key] ?? 0);
    return { ...m, kg, valor: round2((kg / 1000) * Number(tabela[m.key] ?? 0)) };
  });
  return { porMaterial, total: round2(porMaterial.reduce((s, m) => s + m.valor, 0)) };
}

export function totalRecuperado(c: Partial<Composicao>) {
  return round2(
    Number(c.papel ?? 0) + Number(c.plastico ?? 0) + Number(c.vidro ?? 0) + Number(c.metal ?? 0) + Number(c.organicos ?? 0),
  );
}

/** Eficiência de reciclagem: material recuperado ÷ total triado, em %. */
export function eficienciaReciclagem(c: Partial<Composicao>) {
  const recuperado = totalRecuperado(c);
  const triado = recuperado + Number(c.rejeito ?? 0);
  return triado > 0 ? round2((recuperado / triado) * 100) : 0;
}

export const kg = (n: number | null | undefined) =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(Number(n ?? 0))} kg`;

export const toneladas = (n: number | null | undefined) =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(Number(n ?? 0) / 1000)} t`;

export const brl = (n: number | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(Number(n ?? 0));

export const dataHora = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso))
    : "—";

export const hashCurto = (h: string | null | undefined) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : "—");

export const brlCentavos = (n: number | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(Number(n ?? 0));
