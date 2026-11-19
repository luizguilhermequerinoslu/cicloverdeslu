import { describe, expect, it } from "vitest";

import { calcularIncentivos, calcularPesoLiquido, eficienciaReciclagem, variacaoPercentual } from "./dominio";

describe("Pesagem", () => {
  it("peso líquido = peso bruto − tara", () => {
    expect(calcularPesoLiquido(9840, 7200).liquido).toBe(2640);
  });

  it("rejeita tara maior ou igual ao peso bruto", () => {
    const r = calcularPesoLiquido(7000, 7200);
    expect(r.liquido).toBeNull();
    expect(r.erro).toBe("A tara deve ser menor que o peso bruto");
  });

  it("exige peso bruto positivo", () => {
    expect(calcularPesoLiquido(0, 100).liquido).toBeNull();
  });
});

describe("Indicadores", () => {
  it("eficiência = recuperado ÷ (recuperado + rejeito)", () => {
    expect(eficienciaReciclagem({ papel: 600, plastico: 200, rejeito: 200 })).toBe(80);
  });

  it("incentivos somam R$/t por material e ignoram rejeito", () => {
    const r = calcularIncentivos({ papel: 1000, metal: 500, rejeito: 9000 }, { papel: 450, metal: 3200 });
    expect(r.total).toBe(450 + 1600);
  });

  it("incentivos usam os valores atualizados pelo administrador", () => {
    const r = calcularIncentivos({ plastico: 2000 }, { plastico: 1500 });
    expect(r.total).toBe(3000);
  });

  it("material sem valor cadastrado não gera incentivo", () => {
    expect(calcularIncentivos({ vidro: 5000 }, {}).total).toBe(0);
  });

  it("variação percentual entre valor anterior e novo", () => {
    expect(variacaoPercentual(400, 500)).toBe(25);
    expect(variacaoPercentual(0, 500)).toBeNull();
  });
});
