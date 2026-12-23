import type { Categoria, Producto } from "./types";
import { esParaEspecie, idsRama, type ClaveEspecie } from "./navegacion";
import { enOferta } from "./ofertas";

export interface ParametrosCatalogo {
  q?: string;
  c?: string;
  cats?: string;
  para?: string;
  orden?: string;
  disponibles?: string;
  marca?: string;
  sub?: string;
  ofertas?: string;
}

export interface MetadataLandingCatalogo {
  title: string;
  description: string;
  canonical: string;
  /** false en búsquedas y combinaciones de filtros: canonical a /catalogo para consolidar la autoridad SEO. */
  indexable: boolean;
}

const DESC_BASE =
  "Precios con IVA incluido, retiro gratis en tienda en Heredia y entrega hoy en Heredia si pedís antes de las 4 p.m.";

function clavesExtraConValor(params: ParametrosCatalogo, permitidas: string[]): string[] {
  const claves = Object.keys(params) as (keyof ParametrosCatalogo)[];
  return claves.filter((k) => {
    if (permitidas.includes(k)) return false;
    const v = params[k];
    if (v === undefined || v === null) return false;
    const s = String(v).trim();
    if (!s) return false;
    if (k === "orden" && s === "relevancia") return false;
    return true;
  });
}

function contarEnRama(productos: Producto[], categorias: Categoria[], catId: number, para: ClaveEspecie | null): number {
  const rama = new Set(idsRama(categorias, catId));
  return productos.filter(
    (p) =>
      p.disponible &&
      p.categoria_id !== null &&
      rama.has(p.categoria_id) &&
      (!para || esParaEspecie(p.mascota, para)),
  ).length;
}

/**
 * Metadata y canonical del catálogo.
 *
 * Antes TODAS las variantes de `/catalogo` (`?para=perro`, `?cats=188`,
 * `?ofertas=1`) tenían `title: "Catálogo"` y `canonical: /catalogo`. Como los
 * enlaces principales del menú apuntan a esas URLs, Google recibía la señal de
 * «no me indexes, indexá solo la página genérica» y el sitio no podía
 * posicionarse en búsquedas locales como «alimento para perros Heredia».
 *
 * Solución: una lista cerrada y limpia de páginas de entrada con contenido
 * real (especie, ofertas, categoría raíz, y categoría raíz + especie con al
 * menos 4 productos disponibles) recibe título, descripción, canonical a sí
 * misma e indexación. Cualquier búsqueda (`q`), filtro por marca/subcategoría
 * o combinación arbitraria sigue consolidando su autoridad en `/catalogo`.
 */
export function metadataCatalogo(
  params: ParametrosCatalogo,
  categorias: Categoria[],
  productos: Producto[],
): MetadataLandingCatalogo {
  const baseFallback: MetadataLandingCatalogo = {
    title: "Catálogo",
    description:
      "Juguetes, collares, camas e higiene para perros y gatos en Costa Rica. Buscá y filtrá por categoría y disponibilidad. Retiro en tienda sin costo.",
    canonical: "/catalogo",
    indexable: false,
  };

  const paraCrudo = (params.para ?? "").toLowerCase();
  const para: ClaveEspecie | null = paraCrudo === "perro" || paraCrudo === "gato" ? paraCrudo : null;
  const palabraEspecie = para === "perro" ? "perros" : "gatos";

  // 1. Solo especie: ?para=perro | ?para=gato
  if (para && !params.ofertas && !params.cats && clavesExtraConValor(params, ["para"]).length === 0) {
    return {
      title: `Productos para ${palabraEspecie} en Heredia`,
      description:
        para === "perro"
          ? `Alimento, snacks, correas, arneses, camas y juguetes para perros. ${DESC_BASE}`
          : `Alimento, arena, rascadores, snacks y juguetes para gatos. ${DESC_BASE}`,
      canonical: `/catalogo?para=${para}`,
      indexable: true,
    };
  }

  // 2. Solo ofertas: ?ofertas=1
  if (
    params.ofertas === "1" &&
    !params.cats &&
    !para &&
    clavesExtraConValor(params, ["ofertas"]).length === 0
  ) {
    if (!productos.some((p) => p.disponible && enOferta(p))) return baseFallback;
    return {
      title: "Ofertas en productos para mascotas",
      description: `Productos de perros y gatos rebajados hoy en Heredia, con stock disponible. ${DESC_BASE}`,
      canonical: "/catalogo?ofertas=1",
      indexable: true,
    };
  }

  // 3. Una sola categoría raíz (opcionalmente con especie)
  const catsTexto = (params.cats ?? "").trim();
  if (catsTexto && !catsTexto.includes(",") && !params.ofertas && clavesExtraConValor(params, ["cats", "para"]).length === 0) {
    const id = Number.parseInt(catsTexto, 10);
    const categoria = categorias.find((c) => c.id === id && c.padre_id === null);
    if (!categoria) return baseFallback;
    const cuantos = contarEnRama(productos, categorias, categoria.id, para);
    if (cuantos === 0 || (para && cuantos < 4)) return baseFallback;

    const path = para ? `/catalogo?cats=${categoria.id}&para=${para}` : `/catalogo?cats=${categoria.id}`;
    const nombreCat = categoria.nombre;
    const tituloBase = para
      ? nombreCat.toLowerCase().includes(palabraEspecie.slice(0, -1))
        ? `${nombreCat} en Heredia`
        : `${nombreCat} para ${palabraEspecie}`
      : nombreCat === "Otras mascotas" || nombreCat === "Acuario"
        ? `${nombreCat} en Heredia`
        : `${nombreCat} para mascotas`;

    return {
      title: tituloBase,
      description: `Comprá ${nombreCat.toLowerCase()}${para ? ` para ${palabraEspecie}` : ""} en Heredia: ${cuantos} productos disponibles en AllPetcr.com. ${DESC_BASE}`,
      canonical: path,
      indexable: true,
    };
  }

  return baseFallback;
}

/** URLs limpias del catálogo que deben ir en el sitemap (siempre con productos). */
export function rutasLandingCatalogo(
  categorias: Categoria[],
  productos: Producto[],
): { path: string; priority: number; changeFrequency: "daily" | "weekly" }[] {
  const salida: { path: string; priority: number; changeFrequency: "daily" | "weekly" }[] = [
    { path: "/catalogo?para=perro", priority: 0.9, changeFrequency: "daily" },
    { path: "/catalogo?para=gato", priority: 0.9, changeFrequency: "daily" },
  ];
  if (productos.some((p) => p.disponible && enOferta(p))) {
    salida.push({ path: "/catalogo?ofertas=1", priority: 0.85, changeFrequency: "daily" });
  }
  const raices = categorias.filter((c) => c.padre_id === null).sort((a, b) => a.orden - b.orden);
  for (const r of raices) {
    const totalRama = contarEnRama(productos, categorias, r.id, null);
    if (totalRama > 0) {
      salida.push({ path: `/catalogo?cats=${r.id}`, priority: 0.8, changeFrequency: "daily" });
      for (const para of ["perro", "gato"] as const) {
        if (contarEnRama(productos, categorias, r.id, para) >= 4) {
          salida.push({ path: `/catalogo?cats=${r.id}&para=${para}`, priority: 0.7, changeFrequency: "weekly" });
        }
      }
    }
  }
  return salida;
}
