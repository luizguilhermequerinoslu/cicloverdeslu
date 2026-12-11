import type { MaterialIncentivado } from "./dominio";

/** Referências do documento enviado; médias históricas, não cotações atuais. */
export const FONTES_SLU = {
  cooperativas: "https://www.slu.df.gov.br/cooperativas-de-catadores",
  venda: "https://www.slu.df.gov.br/documents/d/slu/relatorio-de-atividades-slu-2024-2",
  remuneracao: "https://www.slu.df.gov.br/documents/d/slu/relatorio-de-atividades-slu-2025",
} as const;

export const PRECOS_VENDA_2024: Record<MaterialIncentivado, number> = {
  papel: 440, plastico: 1120, metal: 1090, vidro: 70, organicos: 0,
};
export const MOTIVO_REFERENCIA_SLU = "Relatório de Atividades SLU 2024/2025";

export const FONTE_MATERIAL: Record<MaterialIncentivado, { texto: string; publicado: boolean; url: string }> = {
  papel: { texto: "Relatório de Atividades SLU 2024 (média de notas fiscais — R$ 0,44/kg)", publicado: true, url: FONTES_SLU.venda },
  plastico: { texto: "Relatório de Atividades SLU 2024 (média de notas fiscais — R$ 1,12/kg)", publicado: true, url: FONTES_SLU.venda },
  vidro: { texto: "Relatório de Atividades SLU 2024 (média de notas fiscais — R$ 0,07/kg)", publicado: true, url: FONTES_SLU.venda },
  metal: { texto: "Relatório de Atividades SLU 2024 (média de notas fiscais — R$ 1,09/kg)", publicado: true, url: FONTES_SLU.venda },
  organicos: { texto: "Não publicado no Relatório de Atividades SLU 2024", publicado: false, url: FONTES_SLU.venda },
};

export const REMUNERACAO_SLU = [
  { unidade: "Galpões", base: 550, bonus: 23.90, maximo: 573.90 },
  { unidade: "UTMB Asa Sul", base: 510.91, bonus: 23.90, maximo: 534.81 },
  { unidade: "UTMB P Sul", base: 498.67, bonus: 23.90, maximo: 522.57 },
] as const;

export function calcularRemuneracaoSLU(entrada: number, rejeito: number, base: number) {
  if (![entrada, rejeito, base].every(Number.isFinite) || entrada < 0 || rejeito < 0 || rejeito > entrada || base < 0) return null;
  const elegivelKg = entrada - rejeito;
  return { elegivelKg, valorBase: Math.round((elegivelKg / 1000) * base * 100) / 100 };
}

export const COOPERATIVAS_SLU = [
  {
    "sigla": "COOPERNOES",
    "nome": "Coop. de Trabalho e de Material Reciclado e de Educação Ambiental Nova Esperança",
    "unidade": "CIR – SCIA",
    "coleta": "SCIA/Estrutural",
    "servico": "T+C"
  },
  {
    "sigla": "CTELS",
    "nome": "Coop. de Trabalho Especial Liberdade para Sonhar",
    "unidade": "CIR – SCIA",
    "coleta": "Arniqueira",
    "servico": "T+C"
  },
  {
    "sigla": "RECICLO",
    "nome": "Coop. de Trabalho de Coleta Seletiva de Materiais Recicláveis e Resíduos Sólidos",
    "unidade": "CIR – SCIA",
    "coleta": "Park Way (exceto qd. 3–5)",
    "servico": "T+C"
  },
  {
    "sigla": "COORACE",
    "nome": "Coop. de Trabalho de Reciclagem Ambiental da Cidade Estrutural",
    "unidade": "CIR – SCIA",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "COOPERCAP",
    "nome": "Coop. de Trabalho de Catadores da Cidade Estrutural",
    "unidade": "CIR – SCIA",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "AMBIENTE",
    "nome": "Associação dos Catadores Ambientalistas da Estrutural",
    "unidade": "CIR – SCIA",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "Flor do Cerrado",
    "nome": "Coop. de Trabalho de Catadores Flor do Cerrado",
    "unidade": "CIR – SCIA",
    "coleta": "Planaltina II",
    "servico": "T+C"
  },
  {
    "sigla": "Recicla Brasília",
    "nome": "Associação dos Catadores de Materiais Recicláveis do DF",
    "unidade": "CIR – SCIA",
    "coleta": "Lago Sul",
    "servico": "T+C"
  },
  {
    "sigla": "Construir",
    "nome": "Coop. de Trabalho de Reciclagem Ambiental",
    "unidade": "CIR – SCIA",
    "coleta": "Vicente Pires (Col. Agríc. Samambaia)",
    "servico": "T+C"
  },
  {
    "sigla": "COOPERLIVRE",
    "nome": "Coop. de Trabalho dos Catadores de Materiais Recicláveis Cooperlivre",
    "unidade": "CIR – SCIA",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "Vencendo Obstáculos",
    "nome": "Cooperativa Vencendo os Obstáculos",
    "unidade": "CIR – SCIA",
    "coleta": "Cruzeiro Velho",
    "servico": "T+C"
  },
  {
    "sigla": "Nova Superação",
    "nome": "Coop. de Trabalho de Catadores de Mat. Recicláveis e de Educação Ambiental Nova Superação",
    "unidade": "CIR – SCIA",
    "coleta": "SIA",
    "servico": "T+C"
  },
  {
    "sigla": "Recicle a Vida",
    "nome": "Recicle a Vida Coop. de Trabalho de Catadores do DF",
    "unidade": "Galpão QNM 28 – Ceilândia",
    "coleta": "Samambaia",
    "servico": "T+C"
  },
  {
    "sigla": "ECOLIMPO",
    "nome": "Coop. de Trabalho de Catadores Ecolimpo Ltda.",
    "unidade": "Galpão ADE – São Sebastião",
    "coleta": "Jd. Mangueiral/Jd. Botânico",
    "servico": "T+C"
  },
  {
    "sigla": "COOPERE",
    "nome": "Coop. de Trabalho de Catadores de Mat. Recicláveis e Reutilizáveis Ambiental",
    "unidade": "IRR P Sul – Ceilândia",
    "coleta": "Riacho Fundo I e II",
    "servico": "T+C"
  },
  {
    "sigla": "RECICONSTRU",
    "nome": "Coop. de Trabalho de Reciclagem de Resíduos da Construção Civil e Derivados",
    "unidade": "IRR P Sul – Ceilândia",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "PLASFERRO",
    "nome": "Coop. de Trabalho de Reciclagem Ambiental",
    "unidade": "IRR P Sul – Ceilândia",
    "coleta": "Jardim Botânico III",
    "servico": "T+C"
  },
  {
    "sigla": "R3",
    "nome": "R3 Coop. de Catadores de Santa Maria",
    "unidade": "Galpão QR 517 – Santa Maria",
    "coleta": "Santa Maria",
    "servico": "T+C"
  },
  {
    "sigla": "Renascer",
    "nome": "Coop. de Trabalho de Catadores de Materiais Recicláveis",
    "unidade": "Galpão SIA Trecho 17",
    "coleta": "Candangolândia e N. Bandeirante",
    "servico": "T+C"
  },
  {
    "sigla": "COOPATIVA",
    "nome": "Coop. de Trabalho Popular de Coleta Seletiva de Produtos Recicláveis",
    "unidade": "Galpão SIA Trecho 17",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "COOPERLIMPO",
    "nome": "Coop. de Trabalho de Catadores do Brasil",
    "unidade": "SAAN e UTMB Asa Sul",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "COOPERFÉ",
    "nome": "Coop. de Trabalho dos Catadores Cooperfé",
    "unidade": "Galpão SCIA Qd. 9",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "CORTRAP",
    "nome": "Cortrap Coop. de Trabalho de Reciclagem e Produção",
    "unidade": "Galpão SCIA Qd. 9",
    "coleta": "Jardim Botânico I",
    "servico": "T+C"
  },
  {
    "sigla": "CATAGUAR",
    "nome": "Assoc. dos Catadores de Papel, Papelão e Mat. Recicláveis do Guará",
    "unidade": "UTMB P Sul – Ceilândia",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "APCORC",
    "nome": "Assoc. Pré-Cooperativista dos Catadores e Recicladores de Ceilândia",
    "unidade": "UTMB P Sul – Ceilândia",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "Planalto",
    "nome": "Planalto Cooperativa Ambiental",
    "unidade": "— (Nova Colina, Sobradinho)",
    "coleta": "Sobradinho II e Fercal",
    "servico": "C"
  },
  {
    "sigla": "CRV",
    "nome": "Coop. de Trabalho de Reciclagem do Varjão",
    "unidade": "Galpão Varjão Qd. 2",
    "coleta": "Lago Norte e Varjão",
    "servico": "T+C"
  },
  {
    "sigla": "Recicla Mais Brasil",
    "nome": "Coop. de Trabalho Recicla Mais Brasil",
    "unidade": "Paranoá",
    "coleta": "Paranoá, Itapoã e Jd. Botânico II",
    "servico": "T+C"
  },
  {
    "sigla": "Recicla Mais",
    "nome": "Coop. de Trabalho Reciclamais",
    "unidade": "Nova Colina – Sobradinho",
    "coleta": "Planaltina I",
    "servico": "T+C"
  },
  {
    "sigla": "CRB",
    "nome": "Coop. de Trabalho de Reciclagem de Brazlândia",
    "unidade": "IRR Brazlândia",
    "coleta": "Brazlândia",
    "servico": "T+C"
  },
  {
    "sigla": "Renove",
    "nome": "Coop. de Trabalho Renove de Resíduos Sólidos de Brasília",
    "unidade": "UTMB Asa Sul",
    "coleta": "—",
    "servico": "T"
  },
  {
    "sigla": "COOPERDIFE",
    "nome": "Coop. de Trabalho de Reciclagem Ambiental do DF e RIDE",
    "unidade": "Galpão Setor de Indústrias – Sobradinho",
    "coleta": "Sobradinho I",
    "servico": "T+C"
  }
] as const;

export const COOPERATIVAS_A_CONFIRMAR = ["Acoplano", "Coopambiente", "Cootraempocap", "Sonho de Liberdade"] as const;

export function cooperativaPorSigla(sigla: string) {
  return COOPERATIVAS_SLU.find((c) => c.sigla === sigla);
}

export function entidadeCooperativa(sigla: string) {
  const c = cooperativaPorSigla(sigla);
  return c ? `${c.sigla} — ${c.nome} · ${c.unidade}` : null;
}

/** Contrato anual da coleta seletiva (Relatório SLU 2025): pago por contrato, não por tonelada. */
export const CONTRATO_COLETA_SELETIVA_ANUAL = 13_400_000;

/** Resumo da rede contratada a partir da lista oficial (sem dados operacionais). */
export function resumoRedeSLU() {
  const coop = COOPERATIVAS_SLU;
  const triagem = coop.filter((c) => c.servico.includes("T")).length;
  const coleta = coop.filter((c) => c.servico.includes("C")).length;
  const unidades = new Map<string, number>();
  for (const c of coop) if (!c.unidade.startsWith("—")) unidades.set(c.unidade, (unidades.get(c.unidade) ?? 0) + 1);
  const porUnidade = [...unidades].map(([unidade, total]) => ({ unidade, total })).sort((a, b) => b.total - a.total);
  return { cooperativas: coop.length, aConfirmar: COOPERATIVAS_A_CONFIRMAR.length, triagem, coleta, unidades: porUnidade.length, porUnidade };
}

/** Painel SLU "Remoção do Descarte Irregular" (2026, jan–fev), enviado pelo usuário. */
export const DESCARTE_IRREGULAR_2026 = {
  periodo: "jan–fev/2026",
  valorPago: 10_887_561.37,
  coletas: 11_346,
  toneladas: 98_585.22,
  porMes: [{ mes: "Janeiro", t: 52_500 }, { mes: "Fevereiro", t: 46_100 }],
  maioresRA: [{ ra: "Ceilândia", t: 10_720.25 + 5_911.65 }, { ra: "Arniqueira", t: 1_666.47 + 2_695.4 }, { ra: "Brazlândia", t: 2_017.97 + 2_485.04 }],
} as const;

/** Relatório de arrecadação (boletos de transportadores de entulho), enviado pelo usuário. */
export const ARRECADACAO_ENTULHO = {
  total: 688_374.85,
  mesesNegativos: 5,
} as const;

export function custoPorTonelada(valor: number, t: number) {
  return t > 0 ? Math.round((valor / t) * 100) / 100 : 0;
}
