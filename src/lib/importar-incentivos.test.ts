import { describe, expect, it } from "vitest";

import { lerCsv, lerValorMonetario, validarPlanilha } from "./importar-incentivos";

const ATUAIS = { papel: 450, plastico: 1100, vidro: 180, metal: 3200, organicos: 90 };

describe("Leitura de valores da planilha", () => {
  it("aceita formato brasileiro com milhar e centavos", () => {
    expect(lerValorMonetario("R$ 1.100,50")).toBe(1100.5);
    expect(lerValorMonetario("3.200")).toBe(3200);
    expect(lerValorMonetario("450,00")).toBe(450);
  });

  it("aceita formato internacional e números da planilha", () => {
    expect(lerValorMonetario("1100.5")).toBe(1100.5);
    expect(lerValorMonetario("1,100.50")).toBe(1100.5);
    expect(lerValorMonetario(520)).toBe(520);
  });

  it("rejeita textos que não são número", () => {
    expect(lerValorMonetario("abc")).toBeNull();
    expect(lerValorMonetario("1,2,3")).toBeNull();
  });
});

describe("Validação da importação", () => {
  it("exige as colunas Material e Valor", () => {
    const r = validarPlanilha([["Nome", "Quantidade"], ["Papel", "500"]], ATUAIS);
    expect(r.valido).toBe(false);
    expect(r.erros[0]).toContain("Cabeçalho não encontrado");
  });

  it("separa materiais alterados, iguais e ausentes", () => {
    const r = validarPlanilha(
      [
        ["Material", "Valor (R$/t)"],
        ["Papel", "500,00"],
        ["Plástico", 1100],
        ["metais", "3.500"],
      ],
      ATUAIS,
    );
    expect(r.valido).toBe(true);
    expect(r.alteracoes).toEqual({ papel: 500, metal: 3500 });
    expect(r.linhas.find((l) => l.material === "plastico")?.situacao).toBe("igual");
    expect(r.ausentes).toEqual(["vidro", "organicos"]);
  });

  it("bloqueia o salvamento com material desconhecido, repetido, valor negativo ou vazio", () => {
    const r = validarPlanilha(
      [
        ["Material", "Valor"],
        ["Isopor", "100"],
        ["Papel", "500"],
        ["papel", "600"],
        ["Vidro", "-10"],
        ["Metal", ""],
      ],
      ATUAIS,
    );
    expect(r.valido).toBe(false);
    expect(r.linhas.filter((l) => l.situacao === "erro")).toHaveLength(4);
  });

  it("ignora rejeito sem bloquear", () => {
    const r = validarPlanilha([["Material", "Valor"], ["Rejeito", "10"], ["Vidro", "200"]], ATUAIS);
    expect(r.valido).toBe(true);
    expect(r.linhas[0]?.situacao).toBe("ignorado");
  });

  it("não permite salvar quando nada mudou", () => {
    const r = validarPlanilha([["Material", "Valor"], ["Papel", "450"]], ATUAIS);
    expect(r.valido).toBe(false);
  });

  it("avisa variações acima de 100% sem bloquear", () => {
    const r = validarPlanilha([["Material", "Valor"], ["Vidro", "400"]], ATUAIS);
    expect(r.valido).toBe(true);
    expect(r.linhas[0]?.aviso).toBeDefined();
  });

  it("lê CSV com ponto e vírgula e aspas", () => {
    expect(lerCsv('\uFEFFMaterial;Valor (R$/t)\r\n"Papel";"1.100,50"\r\n')).toEqual([
      ["Material", "Valor (R$/t)"],
      ["Papel", "1.100,50"],
    ]);
  });
});
