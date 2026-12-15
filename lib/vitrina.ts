import type { Producto } from "./types";
import { puntajeFicha } from "./publicacion";
import { claveVisual } from "./variantes";
import { claveMarca } from "./filtrosCatalogo";

/** Cuántas tarjetas trae "La vitrina" de la portada. */
export const CANTIDAD_VITRINA = 12;

/**
 * Marcas que dan la cara en la portada (12/12/2026, pedido de Oscar: «que
 * salgan los mejores y más lindos productos que tenemos, marcas como
 * Ruffwear, Zee.Dog, Gosbi, Taste of the Wild… no lo más barato y
 * corriente»). En este orden se van turnando en la vitrina: una tarjeta por
 * marca antes de repetir ninguna. Para sumar o quitar una marca basta con
 * editar esta lista (se compara sin mayúsculas, tildes ni puntos).
 */
export const MARCAS_DESTACADAS = [
  "Ruffwear", "Zee.Dog", "Gosbi", "Taste of the Wild", "Farmina N&D",
  "KONG", "P.L.A.Y.", "NutriSource", "Farmina Vet Life", "Open Farm",
];

const CLAVES_DESTACADAS = MARCAS_DESTACADAS.map(claveMarca);

/** Posición de la marca en MARCAS_DESTACADAS, o -1 si no es destacada. */
export function rangoMarca(p: Pick<Producto, "marca">): number {
  const clave = claveMarca((p.marca ?? "").trim());
  return clave ? CLAVES_DESTACADAS.indexOf(clave) : -1;
}

/**
 * "La vitrina" de la portada — merchandising manual con relleno automático
 * (26/09/2026, a pedido de Oscar: "los primeros productos que vea un
 * visitante deben ser los más atractivos y representativos, no los primeros
 * que devuelve la base de datos").
 *
 * ANTES se armaba sola: repartía `disponibles` por categoría en round-robin
 * para que no saliera todo de "Juguetes" (ver el historial de este archivo).
 * Funcionaba, pero no dejaba a Oscar elegir qué producto recibe al
 * visitante — eso lo decide la tienda, no un algoritmo de reparto.
 *
 * AHORA, en dos pasos:
 *
 *   1. DESTACADOS A MANO — los productos marcados `destacado_home` en el
 *      ERP entran primero, en el orden que diga `orden_home` (menor
 *      primero). Nunca alfabético. Se exige foto (`imagen`): esta sección
 *      es una vidriera, y un destacado sin foto no cumple el objetivo de
 *      "productos visualmente atractivos" que pidió Oscar. `disponibles`
 *      ya llega filtrado por stock (`Producto.disponible`), así que un
 *      destacado sin existencia queda afuera solo, sin lógica extra acá.
 *
 *   2. TEMAS Y MARCAS (12/12/2026) — coches, ropa navideña (solo en
 *      temporada), juguetes y productos para gato, intercalados con las
 *      marcas de MARCAS_DESTACADAS (ver PLAN). Siempre de lo mejor de
 *      cada tema, nunca lo más barato, y rota cada 4 horas.
 *
 *   3. RELLENO AUTOMÁTICO — si con eso no se llenan los `cantidad` lugares
 *      (pocos destacados todavía, o alguno se quedó sin stock justo hoy),
 *      el resto se completa con el reparto de siempre: por categoría, la
 *      más surtida primero, sin repetir nombre de producto. Es el mismo
 *      criterio de antes, ahora como respaldo en vez de ser todo el
 *      sistema — para que la vidriera nunca se vea vacía ni "cargada por
 *      SKU" mientras Oscar termina de elegir sus destacados.
 *
 * Ningún producto se repite en la vitrina, tampoco en dos tallas (28/10/2026,
 * lib/variantes.ts → claveVisual). Ningún nombre se repite en la vitrina (ni entre destacados, ni en el
 * relleno, ni entre los dos): el ERP tiene nombres repetidos para
 * variantes ("Arnés chaleco" nueve veces) y dos tarjetas idénticas sin
 * nada que las diferencie no ayudan a nadie en un escaparate de doce.
 *
 * Determinista: mismo catálogo y mismos destacados, misma vitrina. No
 * toca el orden del catálogo completo (/catalogo) ni el de ninguna otra
 * pantalla — esto es solo esta sección de la portada.
 */
export interface OpcionesVitrina {
  /** Turno de 4 horas desde 1970: el producto elegido de cada tema cambia
   *  cada turno, así la vitrina va rotando durante el día. */
  dia?: number;
  /** Ids de la rama «Juguetes» del catálogo. */
  idsJuguetes?: ReadonlySet<number>;
  /** Ids de las ramas de alimento (para que un gato sea accesorio, no comida). */
  idsAlimento?: ReadonlySet<number>;
  /** Fecha de hoy, para saber si es temporada navideña. */
  hoy?: Date;
}

/** Del 1 de noviembre al 6 de enero la vitrina lleva ropa navideña. */
export function esTemporadaNavidena(hoy: Date): boolean {
  const m = hoy.getMonth();
  return m === 10 || m === 11 || (m === 0 && hoy.getDate() <= 6);
}

const NAVIDENO = /navide|santa|reno|ho ho/i;
const COCHE = /\bcoche|cochecito/i;

/**
 * Los temas que Oscar pidió promocionar (12/12/2026: «los coches, la ropita
 * navideña, juguetes, y también productos para gatos»), intercalados con las
 * marcas destacadas. Cada lugar toma el mejor producto disponible de su tema
 * (primero los de marca destacada); si un tema no tiene nada, ese lugar lo
 * ocupa la siguiente marca destacada.
 */
type Tema = "coche" | "navidad" | "juguete" | "gato" | "gatoCosas" | "marca";
// 14/12/2026 (Oscar): la vitrina pasó de 8 a 16 productos; la segunda mitad
// repite los temas en otro orden para que no queden dos iguales seguidos.
const PLAN: Tema[] = [
  "coche", "marca", "navidad", "gato", "juguete", "marca", "navidad", "gatoCosas",
  "marca", "juguete", "coche", "gato", "marca", "navidad", "juguete", "gatoCosas",
];

export function armarVitrina(
  disponibles: Producto[],
  cantidad: number = CANTIDAD_VITRINA,
  opciones: OpcionesVitrina = {},
): Producto[] {
  const dia = opciones.dia ?? Math.floor(Date.now() / (4 * 3_600_000));
  const hoy = opciones.hoy ?? new Date();
  const idsJuguetes = opciones.idsJuguetes ?? new Set<number>();
  const idsAlimento = opciones.idsAlimento ?? new Set<number>();
  const esAlimento = (p: Producto) => p.categoria_id !== null && idsAlimento.has(p.categoria_id);
  const nombresUsados = new Set<string>();
  const vitrina: Producto[] = [];

  // ── 1. Destacados a mano, en el orden que eligió Oscar ──
  const destacados = [...disponibles]
    .filter((p) => p.destacado_home && p.imagen)
    .sort((a, b) => (a.orden_home ?? Number.MAX_SAFE_INTEGER) - (b.orden_home ?? Number.MAX_SAFE_INTEGER));
  for (const p of destacados) {
    if (vitrina.length >= cantidad) break;
    if (nombresUsados.has(claveVisual(p))) continue;
    vitrina.push(p);
    nombresUsados.add(claveVisual(p));
  }

  // ── 2. Temas pedidos por Oscar + marcas destacadas, intercalados ──
  if (vitrina.length < cantidad) {
    const conFoto = disponibles.filter((p) => p.imagen);
    // Los mejores primero: marca destacada, ficha completa y, a igualdad,
    // el de más precio (el producto insignia, no el más barato). Una tarjeta
    // por producto (no una por talla). Cada turno arranca en otro de los 6
    // mejores, así quien vuelve no ve siempre la misma vitrina.
    const ordenar = (lista: Producto[]) => {
      const unicos = new Map<string, Producto>();
      const orden = [...lista].sort(
        (a, b) =>
          Number(rangoMarca(b) >= 0) - Number(rangoMarca(a) >= 0) ||
          Number(!!(b.marca ?? "").trim()) - Number(!!(a.marca ?? "").trim()) ||
          puntajeFicha(b) - puntajeFicha(a) ||
          b.precio_venta - a.precio_venta,
      );
      for (const p of orden) if (!unicos.has(claveVisual(p))) unicos.set(claveVisual(p), p);
      const todos = [...unicos.values()];
      // Solo rota entre los del mismo nivel que el mejor: si hay ropa
      // navideña Nativo, no se cuela un suéter sin marca.
      const nivel = (p: Producto) => (rangoMarca(p) >= 0 ? 2 : (p.marca ?? "").trim() ? 1 : 0);
      const mismoNivel = todos.length ? todos.filter((p) => nivel(p) === nivel(todos[0])).length : 0;
      const tope = Math.min(mismoNivel, 6);
      const corrimiento = tope ? ((dia % tope) + tope) % tope : 0;
      return [...todos.slice(corrimiento, tope), ...todos.slice(0, corrimiento), ...todos.slice(tope)];
    };
    const temas: Record<Exclude<Tema, "marca">, Producto[]> = {
      coche: ordenar(conFoto.filter((p) => COCHE.test(p.nombre))),
      navidad: esTemporadaNavidena(hoy)
        ? ordenar(conFoto.filter((p) => NAVIDENO.test(p.nombre) && !/etiqueta|juguete|adorno/i.test(p.nombre)))
        : [],
      juguete: ordenar(conFoto.filter((p) => p.categoria_id !== null && idsJuguetes.has(p.categoria_id))),
      // Sin dietas veterinarias: son para un gato enfermo, no para antojar.
      gato: ordenar(conFoto.filter((p) => p.mascota === "Gato" && !/vet life|renal|urinary|gastro/i.test(p.nombre))),
      gatoCosas: ordenar(conFoto.filter((p) => p.mascota === "Gato" && !esAlimento(p))),
    };
    const marcas = CLAVES_DESTACADAS.map((_, r) => ordenar(conFoto.filter((p) => rangoMarca(p) === r)));
    let marcaSiguiente = 0;
    const tomar = (lista: Producto[]) => {
      const p = lista.find((x) => !nombresUsados.has(claveVisual(x)));
      if (!p) return false;
      vitrina.push(p);
      nombresUsados.add(claveVisual(p));
      return true;
    };
    // Primero una marca que todavía no esté en la vitrina (si un juguete
    // ya es Zee.Dog, el lugar de marca va para otra); después se repiten.
    const tomarMarca = () => {
      for (const repetir of [false, true]) {
        for (let n = 0; n < marcas.length; n++) {
          const r = (marcaSiguiente + n) % marcas.length;
          if (!repetir && vitrina.some((p) => rangoMarca(p) === r)) continue;
          if (tomar(marcas[r])) { marcaSiguiente = r + 1; return true; }
        }
      }
      return false;
    };
    for (const tema of PLAN) {
      if (vitrina.length >= cantidad) break;
      if (tema === "marca" || !tomar(temas[tema])) tomarMarca();
    }
    while (vitrina.length < cantidad && tomarMarca()) { /* sigue con marcas */ }
  }

  // ── 3. Relleno automático por categoría, si hacen falta más lugares ──
  if (vitrina.length < cantidad) {
    const porCategoria = new Map<number | null, Producto[]>();
    for (const p of disponibles) {
      if (nombresUsados.has(claveVisual(p))) continue; // ya entró como destacado
      const lista = porCategoria.get(p.categoria_id) ?? [];
      lista.push(p);
      porCategoria.set(p.categoria_id, lista);
    }
    const orden = [...porCategoria.keys()].sort(
      (a, b) => (porCategoria.get(b)?.length ?? 0) - (porCategoria.get(a)?.length ?? 0),
    );
    const conFoto = new Map(
      // Dentro de cada categoría, las fichas más completas primero (foto,
      // descripción, marca): sin esto el relleno tomaba lo último cargado
      // en el ERP, que suele ser lo que todavía no tiene descripción.
      [...porCategoria.entries()].map(([cat, lista]) => [
        cat,
        lista.filter((p) => p.imagen).sort((a, b) => puntajeFicha(b) - puntajeFicha(a)),
      ]),
    );
    const indice = new Map<number | null, number>(orden.map((cat) => [cat, 0]));

    for (let vuelta = 0; vitrina.length < cantidad && vuelta < 200; vuelta++) {
      let agregoAlguno = false;
      for (const cat of orden) {
        if (vitrina.length >= cantidad) break;
        const lista = conFoto.get(cat) ?? [];
        let i = indice.get(cat) ?? 0;
        while (i < lista.length && nombresUsados.has(claveVisual(lista[i]))) i++;
        if (i < lista.length) {
          vitrina.push(lista[i]);
          nombresUsados.add(claveVisual(lista[i]));
          indice.set(cat, i + 1);
          agregoAlguno = true;
        } else {
          indice.set(cat, i);
        }
      }
      if (!agregoAlguno) break; // se agotaron los nombres distintos con foto
    }
  }

  return vitrina;
}
