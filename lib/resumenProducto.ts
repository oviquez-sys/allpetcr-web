import type { Producto } from "./types";

/**
 * Versión ligera de `Producto` para las páginas de carrito y checkout.
 *
 * Esas páginas recibían el catálogo completo (más de 1.000 productos) con
 * todos sus campos. La lista se serializa DOS veces en el HTML inicial (el
 * HTML de React y el payload RSC de hidratación), así que cada byte extra por
 * producto cuesta dos veces en el celular del cliente.
 *
 * Acá se arma un objeto nuevo SOLO con las llaves que carrito, checkout y
 * `resolverCarrito` (`lib/carrito.tsx`) leen de verdad: sku, nombre,
 * presentacion, imagen, precio_venta, precio_antes, oferta, disponible y
 * solo_consulta (categoria_id se mantiene por completitud del tipo).
 * Omitir las llaves vacías (en vez de ponerlas en "" o null) ahorra decenas de
 * miles de bytes de payload.
 *
 * Nota sobre precios: los precios de este objeto inicial son la fotografía
 * reciente del catálogo; `/api/checkout` vuelve a verificar precio y stock
 * EN VIVO contra el ERP antes de preparar el pedido de WhatsApp (regla dura
 * que sigue intacta).
 */
export function productoParaResumen(p: Producto): Producto {
  return {
    sku: p.sku,
    nombre: p.nombre,
    categoria_id: p.categoria_id,
    presentacion: p.presentacion,
    descripcion: "",
    mascota: "",
    imagen: p.imagen,
    precio_venta: p.precio_venta,
    disponible: p.disponible,
    ...(p.precio_antes != null ? { precio_antes: p.precio_antes } : {}),
    ...(p.oferta ? { oferta: p.oferta } : {}),
    ...(p.solo_consulta ? { solo_consulta: p.solo_consulta } : {}),
  };
}

export function resumirProductos(lista: Producto[]): Producto[] {
  return lista.map(productoParaResumen);
}
