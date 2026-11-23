import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MATERIAIS_INCENTIVADOS } from "./dominio";
import { nivelPorSinais, perfilMaterial, sinalLinha, type NivelRevisao, type SinalLinha } from "./estatisticas-incentivos";

const Entrada = z.object({
  linhas: z
    .array(
      z.object({
        linha: z.number().int().positive(),
        material: z.enum(MATERIAIS_INCENTIVADOS),
        proposto: z.number().nonnegative().finite(),
      }),
    )
    .min(1)
    .max(20),
});

export interface LinhaAnalisada {
  linha: number;
  nivel: NivelRevisao;
  explicacao: string;
  sinal: SinalLinha;
}

export type RespostaAnalise =
  | { ok: true; resumo: string; linhas: LinhaAnalisada[] }
  | { ok: false; erro: string; status: number };

export const analisarImportacaoIncentivos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Entrada.parse(d))
  .handler(async ({ data, context }): Promise<RespostaAnalise> => {
    const { supabase, userId } = context;
    const { data: admin, error: erroPapel } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (erroPapel) return { ok: false, erro: "Não foi possível verificar sua permissão.", status: 500 };
    if (!admin) return { ok: false, erro: "Apenas administradores podem analisar planilhas de incentivo.", status: 403 };

    const materiais = [...new Set(data.linhas.map((l) => l.material))];
    const [valores, historico] = await Promise.all([
      supabase.from("incentivos_material").select("material, valor_por_tonelada").in("material", materiais),
      supabase
        .from("incentivos_historico")
        .select("material, valor_anterior, valor_novo, created_at")
        .in("material", materiais)
        .order("created_at", { ascending: true })
        .limit(2000),
    ]);
    if (valores.error || historico.error) return { ok: false, erro: "Não foi possível ler o histórico dos materiais.", status: 500 };

    const atuais = new Map((valores.data ?? []).map((v) => [v.material, Number(v.valor_por_tonelada)]));
    const hist = (historico.data ?? []).map((h) => ({ ...h, valor_anterior: Number(h.valor_anterior), valor_novo: Number(h.valor_novo) }));
    const perfis = materiais.map((m) => perfilMaterial(m, hist, atuais.get(m) ?? 0));
    const porMaterial = new Map(perfis.map((p) => [p.material, p]));
    const sinais = data.linhas.map((l) => sinalLinha(l.linha, porMaterial.get(l.material)!, l.proposto));

    const { analisarVariacoes, FalhaAnaliseIA } = await import("./analise-incentivos.server");
    try {
      const analise = await analisarVariacoes(perfis, sinais, getRequest()?.signal);
      const daIA = new Map(analise.linhas.map((l) => [l.linha, l]));
      return {
        ok: true,
        resumo: analise.resumo.slice(0, 600),
        linhas: sinais.map((s) => {
          const ia = daIA.get(s.linha);
          return ia
            ? { linha: s.linha, nivel: ia.nivel, explicacao: ia.explicacao.slice(0, 400), sinal: s }
            : { linha: s.linha, nivel: nivelPorSinais(s), explicacao: "A IA não comentou esta linha; classificação feita só pelos números.", sinal: s };
        }),
      };
    } catch (e) {
      if (e instanceof FalhaAnaliseIA) return { ok: false, erro: e.message, status: e.status };
      console.error("[analisarImportacaoIncentivos]", e);
      return { ok: false, erro: "A análise de IA falhou. Você ainda pode revisar a prévia e salvar.", status: 500 };
    }
  });
