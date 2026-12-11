import { describe, expect, it } from "vitest";
import { guardarPendiente, leerPendiente, limpiarPreferencia, MAX_PREFERENCIA, tipoPreferencia } from "./preferencias";
import type { Categoria } from "./types";

const cats: Categoria[] = [
  { id: 1, nombre: "Alimento", padre_id: null, orden: 1 },
  { id: 2, nombre: "Alimento seco", padre_id: 1, orden: 1 },
  { id: 3, nombre: "Paseo", padre_id: null, orden: 2 },
  { id: 4, nombre: "Juguetes", padre_id: null, orden: 3 },
  { id: 5, nombre: "Peluches", padre_id: 4, orden: 1 },
];

describe("limpiarPreferencia", () => {
  it("deja una sola línea, recortada", () => {
    expect(limpiarPreferencia("  azul\n\ttalla M  ")).toBe("azul talla M");
    expect(limpiarPreferencia("x".repeat(200))).toHaveLength(MAX_PREFERENCIA);
    expect(limpiarPreferencia(5)).toBe("");
  });
});

describe("tipoPreferencia", () => {
  it("no pregunta en alimentos (tampoco en subcategorías)", () => {
    expect(tipoPreferencia({ categoria_id: 2 }, cats, false)).toBeNull();
  });
  it("color y talla en paseo; solo color si ya hay selector de talla", () => {
    expect(tipoPreferencia({ categoria_id: 3 }, cats, false)).toBe("color-talla");
    expect(tipoPreferencia({ categoria_id: 3 }, cats, true)).toBe("color");
  });
  it("solo color en juguetes; nada si es con consulta", () => {
    expect(tipoPreferencia({ categoria_id: 5 }, cats, false)).toBe("color");
    expect(tipoPreferencia({ categoria_id: 5, solo_consulta: "talla" }, cats, false)).toBeNull();
  });
});

describe("pendientes", () => {
  it("guarda y borra lo escrito en la ficha", () => {
    guardarPendiente("A", " rojo ");
    expect(leerPendiente("A")).toBe("rojo");
    guardarPendiente("A", "   ");
    expect(leerPendiente("A")).toBe("");
  });
});
