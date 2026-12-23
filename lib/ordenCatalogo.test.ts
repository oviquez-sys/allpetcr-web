import { describe, expect, it } from "vitest";
import { ordenarPorRelevancia } from "./ordenCatalogo";
import type { Categoria, Producto } from "./types";

const categorias: Categoria[] = [
  { id: 10, nombre: "Paseo", padre_id: null, orden: 4 },
  { id: 101, nombre: "Arneses", padre_id: 10, orden: 1 },
  { id: 20, nombre: "Alimento", padre_id: null, orden: 1 },
  { id: 30, nombre: "Juguetes", padre_id: null, orden: 3 },
  { id: 40, nombre: "Otras mascotas", padre_id: null, orden: 9 },
];

function prod(sku: string, nombre: string, categoria_id: number, extra: Partial<Producto> = {}): Producto {
  return {
    sku, nombre, categoria_id, presentacion: "", descripcion: "descripción completa",
    mascota: "Perro", imagen: "/x.webp", precio_venta: 10000, disponible: true, marca: "Zee.Dog",
    ...extra,
  };
}

// Simula el caso real: arneses Zee.Dog alfabéticos en el ERP y un alimento para conejo primero.
const paseo = Array.from({ length: 6 }, (_, i) => prod(`A${i}`, `Arnés Flyharness modelo ${i}`, 101));
const catalogo = [
  prod("C0", "Alimento para Conejo", 40, { marca: "APM" }),
  ...paseo,
  prod("J1", "Pelota KONG", 30, { marca: "KONG" }),
  prod("F1", "NutriSource Adult 12 lb", 20, { marca: "NutriSource" }),
];

describe("ordenarPorRelevancia", () => {
  it("en catálogo sin búsqueda no pone una sola categoría repetida en la fila 1 y da salida a alimento", () => {
    const r = ordenarPorRelevancia(catalogo, "", categorias, () => "");
    const raicesPrimeros = r.slice(0, 4).map((p) => {
      const cat = categorias.find((c) => c.id === p.categoria_id)!;
      return cat.padre_id ?? cat.id;
    });
    expect(new Set(raicesPrimeros).size).toBeGreaterThanOrEqual(3);
    expect(r.slice(0, 4).some((p) => p.categoria_id === 20 || p.categoria_id === 30)).toBe(true);
    expect(r).toHaveLength(catalogo.length);
  });

  it("con búsqueda conserva la relevancia por nombre sin reordenar por categoría", () => {
    const arnesEnDesc = prod("D1", "Collar de lujo", 20, { descripcion: "viene con correa incluida" });
    const correa = prod("K1", "Correa retráctil 5 m", 10, { descripcion: "" });
    const r = ordenarPorRelevancia([arnesEnDesc, correa], "correa", categorias, () => "");
    expect(r[0].sku).toBe("K1");
  });

  it("siempre pone disponibles antes que agotados", () => {
    const r = ordenarPorRelevancia(
      [prod("X1", "Agotado", 20, { disponible: false }), prod("X2", "Disponible", 20)],
      "",
      categorias,
      () => "",
    );
    expect(r[0].sku).toBe("X2");
  });
});
