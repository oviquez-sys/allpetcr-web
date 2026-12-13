import TarjetaProducto from "@/components/TarjetaProducto";
import type { Producto } from "@/lib/types";

/**
 * FILA DE PRODUCTOS — rediseño del inicio, 26/09/2026.
 *
 * En móvil es una fila horizontal con scroll nativo y `scroll-snap`: el
 * visitante ve dos tarjetas y media, y la media es la invitación a deslizar.
 * En escritorio pasa a grilla de cuatro columnas, porque un carrusel con el
 * mouse obliga a buscar flechas que esconden producto.
 *
 * Cero JavaScript propio: es CSS. Sigue siendo Server Component; lo único
 * que hidrata es el BotonAgregar de cada tarjeta, igual que en el catálogo.
 * Nada de autoplay (DESIGN.md: "Don't add a carousel, autoplay…") — esto es
 * una fila que se desliza con el dedo, no un carrusel que se mueve solo.
 */
export default function CarruselProductos({
  productos,
  nombrePorId,
}: {
  productos: Producto[];
  nombrePorId: Map<number, string>;
}) {
  return (
    // 13/12/2026 (pedido de Oscar): en el celular ya no se desliza de lado;
    // grilla de 2 columnas con todo a la vista, igual que el catálogo.
    <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-12">
      {productos.map((p) => (
        <li key={p.sku} className="min-w-0">
          <TarjetaProducto
            producto={p}
            diferida={false}
            categoria={p.categoria_id === null ? undefined : nombrePorId.get(p.categoria_id)}
          />
        </li>
      ))}
    </ul>
  );
}
