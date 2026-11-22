import { MATERIAIS, MATERIAIS_INCENTIVADOS, variacaoPercentual, type Material, type MaterialIncentivado, type TabelaIncentivos } from "./dominio";

export type Celula = string | number | boolean | Date | null | undefined;

/** Maior valor aceito pela coluna numeric(12,2) do banco. */
export const VALOR_MAXIMO = 9_999_999_999.99;
/** Variações acima deste percentual (para cima ou para baixo) geram aviso, sem bloquear. */
export const VARIACAO_ALERTA = 100;
export const TAMANHO_MAXIMO_ARQUIVO = 2 * 1024 * 1024;

export type Situacao = "alterar" | "igual" | "erro" | "ignorado";

export interface LinhaPrevia {
  linha: number;
  materialOriginal: string;
  material: MaterialIncentivado | null;
  valor: number | null;
  atual: number | null;
  variacao: number | null;
  situacao: Situacao;
  mensagem?: string | undefined;
  aviso?: string | undefined;
}

export interface ResultadoImportacao {
  linhas: LinhaPrevia[];
  erros: string[];
  avisos: string[];
  alteracoes: Partial<Record<MaterialIncentivado, number>>;
  ausentes: MaterialIncentivado[];
  valido: boolean;
}

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const ALIASES: Record<string, Material> = {
  papel: "papel",
  papeis: "papel",
  papelao: "papel",
  papelpapelao: "papel",
  plastico: "plastico",
  plasticos: "plastico",
  vidro: "vidro",
  vidros: "vidro",
  metal: "metal",
  metais: "metal",
  organico: "organicos",
  organicos: "organicos",
  rejeito: "rejeito",
  rejeitos: "rejeito",
};
for (const m of MATERIAIS) ALIASES[normalizar(m.label)] = m.key;

export function identificarMaterial(texto: string): Material | null {
  return ALIASES[normalizar(texto)] ?? null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Lê um valor em reais aceitando formatos brasileiros e internacionais:
 * "1.100,50", "R$ 1.100", "1100.5", 1100.5. Retorna null quando não é um número.
 */
export function lerValorMonetario(v: Celula): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? round2(v) : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/R\$/gi, "").replace(/[\s\u00a0]/g, "");
  if (s === "") return null;
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const ultimaVirgula = s.lastIndexOf(",");
  const ultimoPonto = s.lastIndexOf(".");
  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    // O separador que aparece por último é o decimal.
    s = ultimaVirgula > ultimoPonto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (ultimaVirgula >= 0) {
    if ((s.match(/,/g) ?? []).length > 1) return null;
    s = s.replace(",", ".");
  } else if (ultimoPonto >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.100" ou "3.200.000" = separador de milhar no padrão brasileiro.
    s = s.replace(/\./g, "");
  }
  if ((s.match(/\./g) ?? []).length > 1) return null;
  const n = Number(s);
  return Number.isFinite(n) ? round2(n) : null;
}

const ehCabecalhoMaterial = (t: string) => normalizar(t).startsWith("material");
const ehCabecalhoValor = (t: string) => {
  const n = normalizar(t);
  return n.includes("valor") || n.includes("preco") || n.includes("incentivo") || n === "rt" || n === "rtonelada" || n === "reaistonelada";
};

const textoCelula = (c: Celula) => (c instanceof Date ? c.toISOString() : c == null ? "" : String(c).trim());
const vazia = (c: Celula) => textoCelula(c) === "";

export function validarPlanilha(linhas: Celula[][], atuais: TabelaIncentivos): ResultadoImportacao {
  const resultado: ResultadoImportacao = { linhas: [], erros: [], avisos: [], alteracoes: {}, ausentes: [], valido: false };

  let iCab = -1;
  let colMaterial = -1;
  let colValor = -1;
  for (let i = 0; i < Math.min(linhas.length, 10) && iCab < 0; i++) {
    const row = linhas[i] ?? [];
    const m = row.findIndex((c) => ehCabecalhoMaterial(textoCelula(c)));
    const v = row.findIndex((c, j) => j !== m && ehCabecalhoValor(textoCelula(c)));
    if (m >= 0 && v >= 0) {
      iCab = i;
      colMaterial = m;
      colValor = v;
    }
  }
  if (iCab < 0) {
    resultado.erros.push('Cabeçalho não encontrado. A planilha precisa das colunas "Material" e "Valor (R$/t)".');
    return resultado;
  }

  const vistos = new Map<Material, number>();
  for (let i = iCab + 1; i < linhas.length; i++) {
    const row = linhas[i] ?? [];
    const celMaterial = row[colMaterial];
    const celValor = row[colValor];
    if (vazia(celMaterial) && vazia(celValor)) continue;

    const numeroLinha = i + 1;
    const materialOriginal = textoCelula(celMaterial);
    const base: LinhaPrevia = { linha: numeroLinha, materialOriginal, material: null, valor: null, atual: null, variacao: null, situacao: "erro" };

    if (!materialOriginal) {
      resultado.linhas.push({ ...base, mensagem: "Material não informado" });
      continue;
    }
    const material = identificarMaterial(materialOriginal);
    if (!material) {
      resultado.linhas.push({ ...base, mensagem: `Material desconhecido. Use: ${MATERIAIS_INCENTIVADOS.map((k) => MATERIAIS.find((m) => m.key === k)!.label).join(", ")}` });
      continue;
    }
    if (material === "rejeito") {
      resultado.linhas.push({ ...base, situacao: "ignorado", mensagem: "Rejeito não gera incentivo — linha ignorada" });
      continue;
    }
    const anterior = vistos.get(material);
    if (anterior) {
      resultado.linhas.push({ ...base, material, mensagem: `Material repetido (já informado na linha ${anterior})` });
      continue;
    }
    vistos.set(material, numeroLinha);

    const atual = atuais[material] ?? 0;
    if (vazia(celValor)) {
      resultado.linhas.push({ ...base, material, atual, mensagem: "Valor não informado" });
      continue;
    }
    const valor = lerValorMonetario(celValor);
    if (valor === null) {
      resultado.linhas.push({ ...base, material, atual, mensagem: `Valor inválido: "${textoCelula(celValor)}"` });
      continue;
    }
    if (valor < 0) {
      resultado.linhas.push({ ...base, material, atual, valor, mensagem: "O valor não pode ser negativo" });
      continue;
    }
    if (valor > VALOR_MAXIMO) {
      resultado.linhas.push({ ...base, material, atual, valor, mensagem: "Valor acima do limite permitido" });
      continue;
    }

    const variacao = variacaoPercentual(atual, valor);
    if (Math.round(valor * 100) === Math.round(atual * 100)) {
      resultado.linhas.push({ ...base, material, atual, valor, variacao: 0, situacao: "igual", mensagem: "Igual ao valor atual" });
      continue;
    }
    const aviso = variacao !== null && Math.abs(variacao) > VARIACAO_ALERTA ? "Variação grande — confira o valor" : undefined;
    resultado.linhas.push({ ...base, material, atual, valor, variacao, situacao: "alterar", aviso });
    resultado.alteracoes[material] = valor;
  }

  resultado.ausentes = MATERIAIS_INCENTIVADOS.filter((k) => !vistos.has(k));
  if (resultado.linhas.length === 0) resultado.erros.push("A planilha não tem nenhuma linha de material abaixo do cabeçalho.");

  const comErro = resultado.linhas.filter((l) => l.situacao === "erro").length;
  const qtdAlteracoes = Object.keys(resultado.alteracoes).length;
  if (comErro > 0) resultado.erros.push(`${comErro} ${comErro === 1 ? "linha precisa" : "linhas precisam"} de correção antes de salvar.`);
  if (resultado.ausentes.length > 0) {
    const nomes = resultado.ausentes.map((k) => MATERIAIS.find((m) => m.key === k)!.label).join(", ");
    resultado.avisos.push(`Não estão na planilha e continuarão com o valor atual: ${nomes}.`);
  }
  if (comErro === 0 && resultado.linhas.length > 0 && qtdAlteracoes === 0) resultado.avisos.push("Nenhum valor diferente dos atuais — nada para salvar.");

  resultado.valido = resultado.erros.length === 0 && qtdAlteracoes > 0;
  return resultado;
}

/** Lê CSV com separador ; , ou tabulação (detectado pelo cabeçalho), respeitando aspas. */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^\uFEFF/, "");
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? "";
  const contagem = (sep: string) => primeira.split(sep).length - 1;
  const sep = [";", "\t", ","].reduce((melhor, s) => (contagem(s) > contagem(melhor) ? s : melhor), ";");
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const ch = limpo[i];
    if (aspas) {
      if (ch === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) {
      linha.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && limpo[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += ch;
  }
  if (campo !== "" || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}
