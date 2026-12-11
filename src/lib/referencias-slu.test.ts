import { describe, expect, it } from "vitest";
import { calcularIncentivos, UNIDADES_TRIAGEM } from "./dominio";
import { calcularRemuneracaoSLU, COOPERATIVAS_SLU, entidadeCooperativa, PRECOS_VENDA_2024, REMUNERACAO_SLU } from "./referencias-slu";

describe("Referências SLU enviadas", () => {
  it.each([['papel', 440], ['plastico', 1120], ['metal', 1090], ['vidro', 70], ['organicos', 0]] as const)("preço de %s é %s R$/t", (material, valor) => {
    expect(PRECOS_VENDA_2024[material]).toBe(valor);
  });
  it.each([['Galpões', 550, 573.90], ['UTMB Asa Sul', 510.91, 534.81], ['UTMB P Sul', 498.67, 522.57]] as const)("remuneração de %s mantém base, bônus e máximo", (unidade, base, maximo) => {
    const tarifa = REMUNERACAO_SLU.find((r) => r.unidade === unidade);
    expect(tarifa).toEqual({ unidade, base, bonus: 23.90, maximo });
  });
  it("remuneração desconta rejeito do peso de entrada e não adiciona bônus", () => {
    expect(calcularRemuneracaoSLU(2000, 500, 550)).toEqual({ elegivelKg: 1500, valorBase: 825 });
  });
  it("não calcula remuneração quando rejeito excede entrada", () => {
    expect(calcularRemuneracaoSLU(1000, 1001, 550)).toBeNull();
  });
  it("não mistura a venda de material com pagamento SLU", () => {
    expect(calcularIncentivos({ papel: 1000, rejeito: 500, organicos: 1000 }, PRECOS_VENDA_2024).total).toBe(440);
  });
  it("catálogo mantém 32 cooperativas identificadas sem nomes fictícios", () => {
    expect(COOPERATIVAS_SLU).toHaveLength(32);
    expect(new Set(COOPERATIVAS_SLU.map((c) => c.sigla)).size).toBe(32);
    expect(entidadeCooperativa("Renove")).toBe("Renove — Coop. de Trabalho Renove de Resíduos Sólidos de Brasília · UTMB Asa Sul");
    expect(entidadeCooperativa("Cooperativa Renascer do Cerrado")).toBeNull();
  });
  it("inclui as unidades reais do documento", () => {
    expect(UNIDADES_TRIAGEM).toContain("Complexo Integrado de Reciclagem (CIR) – SCIA/Estrutural");
    expect(UNIDADES_TRIAGEM).toContain("IRR Brazlândia");
    expect(UNIDADES_TRIAGEM).not.toContain("CT Asa Sul");
  });
});
import { resumoRedeSLU as resumo, CONTRATO_COLETA_SELETIVA_ANUAL as contrato } from "./referencias-slu";
describe("rede SLU", () => {
  it("conta 32 cooperativas, 4 a confirmar", () => { const r = resumo(); expect(r.cooperativas).toBe(32); expect(r.aConfirmar).toBe(4); });
  it("CIR – SCIA concentra 12 cooperativas", () => { expect(resumo().porUnidade[0]).toEqual({ unidade: "CIR – SCIA", total: 12 }); });
  it("contrato de coleta seletiva é R$ 13,4 milhões/ano", () => { expect(contrato).toBe(13_400_000); });
});

import { custoPorTonelada as cpt, DESCARTE_IRREGULAR_2026 as D } from "./referencias-slu";
describe("Descarte irregular", () => {
  it("custo médio por tonelada", () => {
    expect(cpt(D.valorPago, D.toneladas)).toBe(110.44);
    expect(cpt(100, 0)).toBe(0);
  });
});
