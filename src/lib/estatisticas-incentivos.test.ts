import { describe, expect, it } from "vitest";

import { nivelPorSinais, perfilMaterial, sinalLinha, type AlteracaoHistorica } from "./estatisticas-incentivos";

const h = (de: number, para: number, dia: string): AlteracaoHistorica => ({ material: "papel", valor_anterior: de, valor_novo: para, created_at: `2026-${dia}T12:00:00Z` });
const HIST = [h(400, 420, "01-10"), h(420, 440, "03-10"), h(440, 430, "06-10"), h(430, 450, "09-10")];

describe("Histórico de incentivos", () => {
  it("resume a variação típica de cada material", () => {
    const p = perfilMaterial("papel", HIST, 450, new Date("2026-11-10T12:00:00Z"));
    expect(p.alteracoes).toBe(4);
    expect(p.menor_valor_historico).toBe(400);
    expect(p.maior_valor_historico).toBe(450);
    expect(p.dias_desde_ultima).toBe(61);
  });

  it("variação muito acima da típica gera z-score alto e pede revisão", () => {
    const s = sinalLinha(2, perfilMaterial("papel", HIST, 450), 900);
    expect(s.variacao_pct).toBe(100);
    expect(s.z_score!).toBeGreaterThan(2);
    expect(nivelPorSinais(s)).toBe("revisar");
  });

  it("valor 10x maior é sinalizado como possível erro de digitação", () => {
    const s = sinalLinha(2, perfilMaterial("papel", [], 450), 4500);
    expect(s.possivel_erro_digitacao).toBe(true);
    expect(s.sem_historico).toBe(true);
  });

  it("variação coerente com o histórico é normal", () => {
    const s = sinalLinha(2, perfilMaterial("papel", HIST, 450), 460);
    expect(s.fora_da_faixa_pct).toBeGreaterThan(0);
    expect(s.possivel_erro_digitacao).toBe(false);
    expect(nivelPorSinais(sinalLinha(2, perfilMaterial("papel", HIST, 450), 440))).toBe("normal");
  });
});
