import type { MetadataRoute } from "next";
import { getCategoriasPublico, getProductosPublico } from "@/lib/data";
import { connection } from "next/server";
import { negocio } from "@/lib/negocio";
import { rutasLandingCatalogo } from "@/lib/catalogoSeo";

/**
 * Sitemap generado desde el catálogo.
 *
 * Se genera, no se escribe a mano: con cientos de productos y cambios diarios,
 * una lista manual queda desactualizada en la primera semana. Las fichas de
 * producto son rutas dinámicas que ningún menú enumera de forma exhaustiva.
 *
 * 23/12/2026 (auditoría SEO): además de productos y páginas fijas, incluye
 * `/navidad`, `/manada` (antes ausentes) y las páginas de entrada limpias del
 * catálogo (Perros, Gatos, Ofertas, categorías raíz y categoría+especie con
 * stock suficiente). Cada una de esas URLs tiene su propio canonical y su
 * título específico en `metadataCatalogo`, así sitemap y canonical no se
 * contradicen (antes solo había 5 URLs no-producto y las categorías apuntaban
 * por canonical a `/catalogo`).
 *
 * /carrito y /checkout quedan fuera a propósito: son páginas de sesión, no
 * contenido indexable.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // En cada pedido, nunca en la compilación (que no tiene ERP).
  await connection();
  const base = negocio.sitioUrl;
  const [productos, categorias] = await Promise.all([getProductosPublico(), getCategoriasPublico()]);

  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/catalogo`, changeFrequency: "daily", priority: 0.9 },
    ...rutasLandingCatalogo(categorias, productos).map((r) => ({
      url: `${base}${r.path}`,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    { url: `${base}/navidad`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/manada`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/contacto`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/sobre-nosotros`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/envios`, changeFrequency: "monthly", priority: 0.5 },
    ...productos.map((p) => ({
      url: `${base}/producto/${encodeURIComponent(p.sku)}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
