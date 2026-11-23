import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, NoObjectGeneratedError, Output, jsonSchema, streamText } from "ai";

import { createLovableAiGatewayRunIdFetch } from "./ai/run-id.server";
import type { NivelRevisao, PerfilMaterial, SinalLinha } from "./estatisticas-incentivos";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODELO = "openai/gpt-6-astra";

export interface AnaliseIA {
  resumo: string;
  linhas: { linha: number; nivel: NivelRevisao; explicacao: string }[];
}

export class FalhaAnaliseIA extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const SCHEMA = jsonSchema<AnaliseIA>({
  type: "object",
  additionalProperties: false,
  required: ["resumo", "linhas"],
  properties: {
    resumo: { type: "string" },
    linhas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["linha", "nivel", "explicacao"],
        properties: {
          linha: { type: "integer" },
          nivel: { type: "string", enum: ["revisar", "atencao", "normal"] },
          explicacao: { type: "string" },
        },
      },
    },
  },
});

const INSTRUCOES = `Você é um analista de auditoria do Serviço de Limpeza Urbana (SLU) do Distrito Federal.
Um administrador enviou uma planilha com novos valores de incentivo ambiental (R$ por tonelada recuperada) por material.
Sua tarefa: identificar variações atípicas em relação ao histórico de CADA material e explicar quais linhas merecem revisão humana antes de salvar.

Você recebe, por material, um perfil do histórico (alterações anteriores, variação típica, faixa de valores já registrada) e, por linha, sinais numéricos já calculados:
- variacao_pct: mudança proposta em relação ao valor atual;
- z_score: quantos desvios-padrão a variação está acima da variação típica (só existe com 3+ alterações);
- fora_da_faixa_pct: quanto o valor proposto sai da faixa já registrada (0 = dentro);
- possivel_erro_digitacao: razão próxima de 10x, 100x, 0,1x etc. (zero a mais ou vírgula trocada).

Classifique cada linha:
- "revisar": provável erro ou mudança fora do padrão do material (possível erro de digitação; z_score ≥ 2; muito fora da faixa; inversão brusca de tendência; variação várias vezes maior que a típica).
- "atencao": incomum mas plausível (variação acima de ~50% sem histórico que a sustente; sai um pouco da faixa; primeira alteração em muito tempo com salto relevante).
- "normal": coerente com o histórico.

Regras:
- Escreva para um servidor público sem formação em estatística: não use termos como "z_score", "desvio-padrão" ou nomes de campos; diga "muito acima da variação habitual deste material", "fora da faixa já praticada" etc.
- Use apenas os números fornecidos. Não invente preços de mercado, datas ou fatos externos.
- Quando o material não tem histórico, diga isso e compare apenas com o valor atual.
- Explicação em português do Brasil, 1 a 2 frases curtas, citando os números que justificam (ex.: "+180% contra variação típica de 8%").
- Inclua exatamente uma entrada por linha recebida, com o mesmo número de linha.
- resumo: 1 a 2 frases dizendo quantas linhas merecem revisão e por quê; se nenhuma, diga que os valores parecem coerentes.`;

function mensagemDoGateway(corpo: string | undefined) {
  if (!corpo) return undefined;
  try {
    const j = JSON.parse(corpo) as { message?: string; error?: { message?: string } };
    return j.message ?? j.error?.message;
  } catch {
    return undefined;
  }
}

function traduzirFalha(e: unknown): FalhaAnaliseIA {
  const erro = APICallError.isInstance(e) ? e : APICallError.isInstance((e as { cause?: unknown })?.cause) ? ((e as { cause: APICallError }).cause) : null;
  const status = erro?.statusCode ?? 500;
  const detalhe = mensagemDoGateway(erro?.responseBody);
  if (status === 402) return new FalhaAnaliseIA(detalhe ?? "Os créditos de IA do espaço de trabalho acabaram. Adicione créditos para usar a análise.", 402);
  if (status === 429) return new FalhaAnaliseIA("Muitas análises em sequência. Aguarde alguns instantes e tente de novo.", 429);
  if (status === 403) return new FalhaAnaliseIA(detalhe ?? "A análise de IA não está disponível para este espaço de trabalho.", 403);
  if (status === 401) return new FalhaAnaliseIA("A análise de IA não está configurada.", 401);
  return new FalhaAnaliseIA("A análise de IA falhou. Você ainda pode revisar a prévia e salvar.", status);
}

export async function analisarVariacoes(perfis: PerfilMaterial[], sinais: SinalLinha[], signal?: AbortSignal): Promise<AnaliseIA> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new FalhaAnaliseIA("A análise de IA não está configurada.", 401);

  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const entrada = JSON.stringify({ perfis_por_material: perfis, linhas_da_planilha: sinais }, null, 1);

  try {
    const result = streamText({
      model: provider.responses(MODELO),
      instructions: INSTRUCOES,
      messages: [{ role: "user", content: `Analise estas linhas:\n${entrada}` }],
      output: Output.object({ schema: SCHEMA }),
      maxRetries: 0,
      ...(signal ? { abortSignal: signal } : {}),
      providerOptions: {
        openai: {
          store: false,
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    const saida = await result.output;
    return saida;
  } catch (e) {
    if (e instanceof FalhaAnaliseIA) throw e;
    if (NoObjectGeneratedError.isInstance(e)) {
      try {
        return JSON.parse(e.text ?? "") as AnaliseIA;
      } catch {
        throw new FalhaAnaliseIA("A IA respondeu em um formato inesperado. Tente analisar novamente.", 502);
      }
    }
    console.error("[analise-incentivos]", e);
    throw traduzirFalha(e);
  }
}
