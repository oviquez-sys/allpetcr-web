import { describe, expect, it } from "vitest";
import { metadataCatalogo, rutasLandingCatalogo } from "./catalogoSeo";
import type { Categoria, Producto } from "./types";

const categorias: Categoria[] = [
  { id: 188, nombre: "Alimento", padre_id: null, orden: 1 },
  { id: 500, nombre: "Perro seco", padre_id: 188, orden: 1 },
  { id: 102, nombre: "Paseo", padre_id: null, orden: 2 },
  { id: 201, nombre: "Otras mascotas", padre_id: null, orden: 3 },
];

function prod(sku: string, categoria_id: number, mascota: string, extra: Partial<Producto> = {}): Producto {
  return {
    sku, categoria_id, mascota, nombre: `Producto ${sku}`, presentacion: "", descripcion: "",
    imagen: "", precio_venta: 10000, disponible: true, ...extra,
  };
}

const productos = [
  ...Array.from({ length: 6 }, (_, i) => prod(`P${i}`, 500, "Perro")),
  ...Array.from({ length: 5 }, (_, i) => prod(`G${i}`, 188, "Gato")),
  prod("C1", 102, "Perro"),
  prod("O1", 201, "Otros"),
];

describe("metadataCatalogo", () => {
  it("da canonical propio y título de especie a ?para=perro", () => {
    const m = metadataCatalogo({ para: "perro" }, categorias, productos);
    expect(m.indexable).toBe(true);
    expect(m.canonical).toBe("/catalogo?para=perro");
    expect(m.title).toContain("perros");
    expect(m.title.length + " | AllPetcr.com".length).toBeLessThanOrEqual(60);
  });

  it("consolida búsquedas y filtros arbitrarios en /catalogo sin index", () => {
    expect(metadataCatalogo({ q: "kibble" }, categorias, productos).indexable).toBe(false);
    expect(metadataCatalogo({ cats: "188,102" }, categorias, productos).canonical).toBe("/catalogo");
    expect(metadataCatalogo({ marca: "zeedog" }, categorias, productos).indexable).toBe(false);
  });

  it("indexa categoría raíz y categoría+especie con suficiente stock, pero no con 1 solo producto", () => {
    expect(metadataCatalogo({ cats: "188" }, categorias, productos).canonical).toBe("/catalogo?cats=188");
    expect(metadataCatalogo({ cats: "188", para: "perro" }, categorias, productos).canonical).toBe("/catalogo?cats=188&para=perro");
    expect(metadataCatalogo({ cats: "102", para: "perro" }, categorias, productos).indexable).toBe(false);
  });

  it("todas las URLs que genera el sitemap tienen canonical hacia sí mismas", () => {
    for (const r of rutasLandingCatalogo(categorias, productos)) {
      const qs = Object.fromEntries(new URLSearchParams(r.path.split("?")[1]));
      const m = metadataCatalogo(qs, categorias, productos);
      expect(m.indexable, r.path).toBe(true);
      expect(m.canonical, r.path).toBe(r.path);
    }
  });
});
