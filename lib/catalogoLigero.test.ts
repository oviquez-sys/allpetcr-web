import { describe, expect, it } from "vitest";
import { compactarCatalogo, expandirCatalogo } from "./catalogoLigero";
import { coincideProducto } from "./busqueda";
import { enOferta } from "./ofertas";
import { ordenarPorRelevancia } from "./ordenCatalogo";
import { agruparTallas } from "./variantes";
import type { Producto } from "./types";

const BASE_IMG = "https://allpetcr-fotos.nyc3.digitaloceanspaces.com/productos/";

const catalogoPrueba: Producto[] = [
  {
    sku: "ABC-1",
    nombre: "Alimento para perro cachorro 3 kg",
    categoria_id: 188,
    presentacion: "3 kg",
    descripcion: "Croquetas ricas en proteína para cachorro de raza mediana, 3 kilogramos.",
    mascota: "Perro",
    marca: "NutriSource",
    imagen: `${BASE_IMG}ABC-1.webp`,
    precio_venta: 12900,
    disponible: true,
    etiquetas: "perro perrito puppy cachorro comida",
    destacado_home: false,
    orden_home: null,
    peso_valor: 3,
    peso_unidad: "kg",
    precio_antes: 15000,
    oferta: { pct: 14, nombre: "Navidad", hasta: "2026-12-24", en_ofertas: true },
  },
  {
    sku: "ABC-2",
    nombre: "Alimento para perro adulto talla M 3 kg",
    categoria_id: 188,
    presentacion: "3 kg",
    descripcion: "Croquetas ricas en proteína para perro adulto, 3 kilogramos.",
    mascota: "Perro",
    marca: "NutriSource",
    imagen: `${BASE_IMG}ABC-2.webp`,
    precio_venta: 12900,
    disponible: true,
    etiquetas: "perro adulto",
    destacado_home: false,
    orden_home: null,
    peso_valor: null,
    peso_unidad: "",
    precio_antes: null,
    oferta: null,
  },
  {
    sku: "COL-9",
    nombre: "Collar ajustable azul",
    categoria_id: 192,
    presentacion: "",
    descripcion: "Collar de nylon acolchado",
    mascota: "Gato",
    marca: "",
    imagen: "",
    precio_venta: 4900,
    disponible: false,
    solo_consulta: "talla",
    precio_antes: null,
    oferta: null,
    orden_home: null,
    peso_valor: null,
    peso_unidad: "",
  },
  {
    sku: "EXT-1",
    nombre: "Producto con foto externa",
    categoria_id: null,
    presentacion: "Unidad",
    descripcion: "",
    mascota: "Otros",
    imagen: "https://otro-cdn.example.com/fotos/x.png",
    precio_venta: 1500,
    disponible: true,
    solo_consulta: "salud",
    destacado_home: true,
    precio_antes: null,
    oferta: null,
    orden_home: null,
    peso_valor: null,
    peso_unidad: "",
  },
  {
    sku: "REL-1",
    nombre: "Producto con ruta relativa",
    categoria_id: 10,
    presentacion: "",
    descripcion: "Texto",
    mascota: "",
    imagen: "/productos/local.jpg",
    precio_venta: 2000,
    disponible: true,
    precio_antes: null,
    oferta: null,
    orden_home: null,
    peso_valor: null,
    peso_unidad: "",
  },
];

describe("catalogoLigero", () => {
  it("reconstruye los productos con exactamente los mismos valores", () => {
    const expandidos = expandirCatalogo(compactarCatalogo(catalogoPrueba));
    expect(JSON.parse(JSON.stringify(expandidos))).toEqual(
      JSON.parse(JSON.stringify(catalogoPrueba)),
    );
  });

  it("conserva descripción, etiquetas, precios, ofertas y consulta para filtros y buscador", () => {
    const orig = catalogoPrueba;
    const exp = expandirCatalogo(compactarCatalogo(orig));
    const terminos = ["cachorro", "coyar", "acolchado", "nutrisource", "3 kg", "adorno"];
    for (const term of terminos) {
      const buscar = (lista: Producto[]) =>
        lista
          .filter((p) =>
            coincideProducto(
              {
                nombre: p.nombre,
                presentacion: p.presentacion,
                descripcion: p.descripcion,
                etiquetas: p.etiquetas,
              },
              term,
            ),
          )
          .map((p) => p.sku);
      expect(buscar(exp)).toEqual(buscar(orig));
    }
    expect(exp.filter(enOferta).map((p) => p.sku)).toEqual(orig.filter(enOferta).map((p) => p.sku));
    const cats = [{ id: 188, nombre: "Alimento", padre_id: null }] as never[];
    expect(ordenarPorRelevancia(exp, "", cats, () => "Alimento").map((p) => p.sku)).toEqual(
      ordenarPorRelevancia(orig, "", cats, () => "Alimento").map((p) => p.sku),
    );
    expect(agruparTallas(exp).map((i) => i.principal.sku)).toEqual(
      agruparTallas(orig).map((i) => i.principal.sku),
    );
  });

  it("reduce drásticamente los bytes serializados", () => {
    const muchos: Producto[] = Array.from({ length: 1014 }, (_, i) => ({
      sku: `NP261022004855${i}`,
      nombre: `Adorno amo leyendo con perro modelo ${i}`,
      marca: i % 3 === 0 ? "Zee.Dog" : i % 3 === 1 ? "NutriSource" : "",
      categoria_id: 200 + (i % 5),
      presentacion: "",
      descripcion: "Figura decorativa blanca de una persona sentada leyendo un libro junto a su perro. Texto de venta.",
      mascota: "Otros",
      peso_valor: null,
      peso_unidad: "",
      precio_venta: 2800 + i,
      disponible: true,
      imagen: `${BASE_IMG}NP261022004855${i}.jpg`,
      destacado_home: false,
      orden_home: null,
      etiquetas: "perro perra perrito dog canino canine adornos y decoracion",
      colores: [],
      precio_antes: null,
      oferta: null,
    } as Producto));
    const originalBytes = Buffer.byteLength(JSON.stringify(muchos));
    const compactoBytes = Buffer.byteLength(JSON.stringify(compactarCatalogo(muchos)));
    expect(compactoBytes / originalBytes).toBeLessThan(0.5);
  });

  it("codifica textos con dobles espacios, saltos y tildes de forma exacta (sin pérdida)", () => {
    const textosRaros = [
      "  Perro  premium\nAlimento  de   alta calidad  ",
      "Sabor pollo\ty arroz, 2 kg — ¡sin conservantes!",
      "perro  perro  perro canino   zee dog",
      "",
    ];
    const lista: Producto[] = textosRaros.map((d, i) => ({
      sku: "TX-" + i, nombre: "Prueba " + i, categoria_id: 1, presentacion: "", descripcion: d,
      mascota: "Perro", imagen: "", precio_venta: 100, disponible: true, etiquetas: d,
    }));
    const exp = expandirCatalogo(compactarCatalogo(lista));
    expect(exp.map((p) => p.descripcion)).toEqual(textosRaros);
    expect(exp.map((p) => p.etiquetas)).toEqual(textosRaros);
  });
});
