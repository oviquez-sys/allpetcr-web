import type { Categoria, Producto } from "./types";

/**
 * COLOR O TALLA PREFERIDA (11/12/2026, pedido de Oscar — «opción B»)
 *
 * Muchos productos vienen en varios colores (o tallas) bajo UN solo código
 * del ERP: la foto muestra todos juntos y, hasta ahora, el pedido decía solo
 * el producto. El cliente ahora puede escribir qué prefiere; viaja con la
 * línea del carrito, en el mensaje de WhatsApp y en la nota del pedido del
 * ERP. La tienda lo revisa en el estante y, si no hay, le escribe antes de
 * cobrar.
 *
 * Es UNA preferencia por producto del carrito (no una línea por color): el
 * carrito, el checkout y el ERP siguen identificando la línea por su código.
 * Quien quiere dos colores lo escribe así: «1 azul y 1 rojo».
 *
 * Cuando el ERP tenga la lista de colores de cada producto (pedido aparte),
 * esto se puede volver botones sin cambiar el carrito.
 */

export const MAX_PREFERENCIA = 80;

export const LEYENDA_PREFERENCIA =
  "Revisamos en tienda que tengamos la talla y el color que elegiste. Si no hay, te escribimos por WhatsApp antes de cobrar para que escojás otro o canceles, sin ningún costo.";

/** Texto seguro para guardar y mandar: una línea, sin caracteres de control. */
export function limpiarPreferencia(valor: unknown): string {
  if (typeof valor !== "string") return "";
  return valor
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PREFERENCIA);
}

// Lo que se escribe en la ficha antes de tocar «Agregar»: lo lee el botón.
// En memoria de la pestaña; no hace falta guardarlo en ningún lado.
const pendientes = new Map<string, string>();

export function guardarPendiente(sku: string, texto: string): void {
  const t = limpiarPreferencia(texto);
  if (t) pendientes.set(sku, t);
  else pendientes.delete(sku);
}

export function leerPendiente(sku: string): string {
  return pendientes.get(sku) ?? "";
}

// Lo que se consume o es de una sola versión: ahí no tiene sentido preguntar.
const SIN_PREFERENCIA = /^(alimento|snacks|salud|arena)/i;
// Donde la talla también puede variar dentro del mismo código.
const CON_TALLA = /^(paseo|ropa)/i;

export type TipoPreferencia = "color" | "color-talla";

/** Categoría principal (la de más arriba) de un producto. */
export function categoriaRaiz(id: number | null | undefined, categorias: Categoria[]): Categoria | null {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  let c = id != null ? porId.get(id) : undefined;
  for (let i = 0; c && c.padre_id !== null && i < 10; i++) c = porId.get(c.padre_id) ?? c;
  return c ?? null;
}

/**
 * Qué preguntarle al cliente en la ficha, o null si nada.
 * Si el producto ya tiene selector de talla, solo se pregunta el color.
 */
export function tipoPreferencia(
  producto: Pick<Producto, "categoria_id" | "solo_consulta">,
  categorias: Categoria[],
  tieneSelectorTalla: boolean,
): TipoPreferencia | null {
  if (producto.solo_consulta) return null;
  const raiz = categoriaRaiz(producto.categoria_id, categorias);
  if (raiz && SIN_PREFERENCIA.test(raiz.nombre)) return null;
  if (tieneSelectorTalla) return "color";
  return raiz && CON_TALLA.test(raiz.nombre) ? "color-talla" : "color";
}
