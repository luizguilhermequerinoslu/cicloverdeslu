/**
 * Estatísticas determinísticas do histórico de cada material. Servem de base
 * numérica para a análise de IA — o modelo explica, mas os números vêm daqui.
 */
export interface AlteracaoHistorica {
  material: string;
  valor_anterior: number;
  valor_novo: number;
  created_at: string;
}

export interface PerfilMaterial {
  material: string;
  valor_atual: number;
  alteracoes: number;
  variacao_media_abs_pct: number | null;
  desvio_padrao_pct: number | null;
  maior_variacao_abs_pct: number | null;
  menor_valor_historico: number | null;
  maior_valor_historico: number | null;
  ultima_alteracao: string | null;
  dias_desde_ultima: number | null;
  ultimas: { data: string; de: number; para: number; variacao_pct: number | null }[];
}

export interface SinalLinha {
  linha: number;
  material: string;
  atual: number;
  proposto: number;
  variacao_pct: number | null;
  /** Quantos desvios-padrão a variação proposta está da variação típica do material. */
  z_score: number | null;
  /** Quanto o valor proposto fica acima (+) ou abaixo (−) da faixa já registrada, em %; 0 dentro da faixa. */
  fora_da_faixa_pct: number | null;
  /** Razão proposto/atual próxima de 10, 100, 0,1 ou 0,01 — sinal típico de zero a mais ou vírgula trocada. */
  possivel_erro_digitacao: boolean;
  sem_historico: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (de: number, para: number) => (de === 0 ? null : r2(((para - de) / de) * 100));

export function perfilMaterial(material: string, historico: AlteracaoHistorica[], valorAtual: number, agora = new Date()): PerfilMaterial {
  const doMaterial = historico.filter((h) => h.material === material).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const variacoes = doMaterial.map((h) => pct(h.valor_anterior, h.valor_novo)).filter((v): v is number => v !== null);
  const abs = variacoes.map(Math.abs);
  const media = abs.length ? abs.reduce((s, v) => s + v, 0) / abs.length : null;
  const desvio = abs.length >= 2 && media !== null ? Math.sqrt(abs.reduce((s, v) => s + (v - media) ** 2, 0) / (abs.length - 1)) : null;
  const valores = doMaterial.flatMap((h) => [h.valor_anterior, h.valor_novo]);
  const ultima = doMaterial.at(-1)?.created_at ?? null;
  return {
    material,
    valor_atual: valorAtual,
    alteracoes: doMaterial.length,
    variacao_media_abs_pct: media === null ? null : r2(media),
    desvio_padrao_pct: desvio === null ? null : r2(desvio),
    maior_variacao_abs_pct: abs.length ? r2(Math.max(...abs)) : null,
    menor_valor_historico: valores.length ? Math.min(...valores) : null,
    maior_valor_historico: valores.length ? Math.max(...valores) : null,
    ultima_alteracao: ultima,
    dias_desde_ultima: ultima ? Math.floor((agora.getTime() - new Date(ultima).getTime()) / 86_400_000) : null,
    ultimas: doMaterial.slice(-5).map((h) => ({ data: h.created_at.slice(0, 10), de: h.valor_anterior, para: h.valor_novo, variacao_pct: pct(h.valor_anterior, h.valor_novo) })),
  };
}

export function sinalLinha(linha: number, perfil: PerfilMaterial, proposto: number): SinalLinha {
  const atual = perfil.valor_atual;
  const variacao = pct(atual, proposto);
  let z: number | null = null;
  if (variacao !== null && perfil.alteracoes >= 3 && perfil.variacao_media_abs_pct !== null && perfil.desvio_padrao_pct) {
    z = r2((Math.abs(variacao) - perfil.variacao_media_abs_pct) / perfil.desvio_padrao_pct);
  }
  const min = Math.min(atual, perfil.menor_valor_historico ?? atual);
  const max = Math.max(atual, perfil.maior_valor_historico ?? atual);
  const fora = proposto > max ? (max === 0 ? null : r2(((proposto - max) / max) * 100)) : proposto < min ? (min === 0 ? null : r2(((proposto - min) / min) * 100)) : 0;
  const razao = atual > 0 ? proposto / atual : 0;
  const perto = (alvo: number) => razao > 0 && Math.abs(Math.log10(razao) - Math.log10(alvo)) < 0.05;
  return {
    linha,
    material: perfil.material,
    atual,
    proposto,
    variacao_pct: variacao,
    z_score: z,
    fora_da_faixa_pct: fora,
    possivel_erro_digitacao: [10, 100, 1000, 0.1, 0.01, 0.001].some(perto),
    sem_historico: perfil.alteracoes === 0,
  };
}

export type NivelRevisao = "revisar" | "atencao" | "normal";

/** Classificação de segurança quando a IA não comenta uma linha: só números, sem interpretação. */
export function nivelPorSinais(s: SinalLinha): NivelRevisao {
  if (s.possivel_erro_digitacao) return "revisar";
  if (s.z_score !== null && s.z_score >= 2) return "revisar";
  if (s.fora_da_faixa_pct !== null && Math.abs(s.fora_da_faixa_pct) > 50) return "revisar";
  if (s.variacao_pct !== null && Math.abs(s.variacao_pct) > 50) return "atencao";
  if (s.fora_da_faixa_pct !== null && Math.abs(s.fora_da_faixa_pct) > 0) return "atencao";
  return "normal";
}
