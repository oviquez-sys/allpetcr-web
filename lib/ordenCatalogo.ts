import type { Categoria, Producto } from "./types";
import { puntajeCoincidencia } from "./busqueda";
import { puntajeFicha } from "./publicacion";

/**
 * Orden «relevancia / destacados» del catálogo.
 *
 * Problema medido en producción (diciembre 2026): al abrir `/catalogo` sin
 * búsqueda, «Disponibles primero» ordenaba por `puntajeFicha` y, a empate
 * (casi todos los completos empatan), conservaba el orden del ERP, que es
 * alfabético. Resultado: el primer producto de toda la tienda era
 * «Alimento para Conejo» (₡1.800, marca APM) seguido de 8 arneses Zee.Dog
 * del mismo modelo en distintos colores. Mal vitrina para una tienda de
 * perros y gatos que quiere vender alimento y recompra.
 *
 * Reglas nuevas:
 * 1. Disponibles primero (igual que antes).
 * 2. Si hay texto de búsqueda, manda `puntajeCoincidencia` (la palabra en el
 *    nombre vale más) y NO se reordena por categoría: quien busca «correa»
 *    quiere correas.
 * 3. Sin texto de búsqueda: primero las fichas completas y los destacados del
 *    ERP (`destacado_home`), y luego se INTERCALA por categoría raíz
 *    (round-robin entre categorías raíz, empezando por las de mayor surtido)
 *    para que las primeras filas muestren variedad real de la tienda en vez
 *    de una sola familia repetida 12 veces.
 *
 * Es determinista (misma entrada → misma salida) y no muta `lista`.
 */
export function ordenarPorRelevancia(
  lista: Producto[],
  termino: string,
  categorias: Categoria[],
  categoriasDeTexto: (id: number | null) => string,
): Producto[] {
  const term = termino.trim().toLowerCase();
  const coincidencia = new Map<string, number>();
  if (term) {
    for (const p of lista) {
      coincidencia.set(
        p.sku,
        puntajeCoincidencia(
          { nombre: p.nombre, presentacion: p.presentacion, descripcion: p.descripcion, etiquetas: p.etiquetas, categorias: categoriasDeTexto(p.categoria_id) },
          term,
        ),
      );
    }
  }

  const ordenadas = [...lista].sort(
    (a, b) =>
      Number(b.disponible) - Number(a.disponible) ||
      (coincidencia.get(b.sku) ?? 0) - (coincidencia.get(a.sku) ?? 0) ||
      Number(Boolean(b.destacado_home)) - Number(Boolean(a.destacado_home)) ||
      puntajeFicha(b) - puntajeFicha(a),
  );

  if (term || ordenadas.length < 3) return ordenadas;

  // Categoría raíz de cada producto (si cuelga de una subcategoría, sube al
  // nivel 1; si la cadena del ERP fuese más profunda, sube hasta la raíz).
  const porId = new Map(categorias.map((c) => [c.id, c]));
  const raizDe = (catId: number | null): number => {
    let actual = catId !== null ? porId.get(catId) : undefined;
    const vistos = new Set<number>();
    while (actual && actual.padre_id !== null && !vistos.has(actual.id)) {
      vistos.add(actual.id);
      const siguiente = porId.get(actual.padre_id);
      if (!siguiente) break;
      actual = siguiente;
    }
    return actual ? actual.id : -1;
  };

  const grupos = new Map<number, Producto[]>();
  for (const p of ordenadas) {
    const r = raizDe(p.categoria_id);
    const g = grupos.get(r);
    if (g) g.push(p);
    else grupos.set(r, [p]);
  }

  // Grupos ordenados por surtido (desc), y a igualdad por el orden en que
  // aparecen en `ordenadas` (estable, gracias al Map que conserva inserción).
  const colas = [...grupos.values()].sort((a, b) => b.length - a.length);
  const salida: Producto[] = [];
  let indice = 0;
  let quedan = ordenadas.length;
  while (quedan > 0) {
    for (const cola of colas) {
      if (indice < cola.length) {
        salida.push(cola[indice]);
        quedan--;
      }
    }
    indice++;
  }
  return salida;
}
