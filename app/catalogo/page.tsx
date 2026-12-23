import CatalogoCliente from "@/components/CatalogoCliente";
import { ESPECIES, type ClaveEspecie } from "@/lib/navegacion";
import { metadataCatalogo, type ParametrosCatalogo } from "@/lib/catalogoSeo";
import { getCategoriasPublico, getProductosPublico } from "@/lib/data";
import { compactarCatalogo } from "@/lib/catalogoLigero";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ParametrosCatalogo>;
}) {
  const [params, categorias, productos] = await Promise.all([
    searchParams,
    getCategoriasPublico(),
    getProductosPublico(),
  ]);
  const m = metadataCatalogo(params, categorias, productos);
  return {
    // Sin sufijo manual: app/layout.tsx agrega " | AllPetcr.com" vía template.
    title: m.title,
    description: m.description,
    alternates: { canonical: m.canonical },
    // Búsquedas y combinaciones arbitrarias: canonical a /catalogo (sin mezclar
    // noindex, para que Google siga rastreando los enlaces dentro de la página).
    ...(m.indexable ? { robots: { index: true, follow: true } } : {}),
  };
}

/**
 * Parámetros que entiende el catálogo:
 *   ?q=texto      búsqueda libre
 *   ?cats=3,7     ids de categoría — los generan los enlaces de navegación
 *   ?c=Nombre     nombre de categoría; se mantiene por compatibilidad con
 *                 enlaces ya compartidos o indexados
 *   ?marca=zeedog,gosbi  claves de marca (ver claveMarca en lib/filtrosCatalogo.ts)
 *   ?sub=190      subcategoría dentro de la categoría elegida
 *   ?ofertas=1    solo lo que está en oferta (promociones del ERP, 04/11/2026)
 *   ?para=perro   especie (perro | gato). Filtro cruzado: se combina con la
 *                 categoría en vez de reemplazarla — ver ESPECIES en
 *                 lib/navegacion.ts
 *
 * `cats` usa ids y no nombres a propósito: un id no se rompe si alguien
 * corrige una tilde en el ERP, y no obliga a que dos archivos escriban el
 * nombre exactamente igual. Ese desajuste es justo lo que tenía rota la
 * navegación (ver lib/navegacion.ts).
 *
 * Los ids que no existen se descartan aquí, en el servidor: así una URL
 * manipulada no llega al cliente como un filtro fantasma que no encuentra
 * nada sin explicar por qué.
 */
export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<ParametrosCatalogo>;
}) {
  const [productos, categorias, params] = await Promise.all([
    getProductosPublico(),
    getCategoriasPublico(),
    searchParams,
  ]);

  const idsIniciales = (params.cats ?? "")
    .split(",")
    .map((x) => Number.parseInt(x.trim(), 10))
    .filter((n) => Number.isInteger(n) && categorias.some((c) => c.id === n));

  // Mismo criterio que con `cats`: un valor que no existe se descarta acá y
  // no llega al cliente como un filtro fantasma.
  const para = (params.para ?? "").toLowerCase();
  const especieInicial =
    (ESPECIES.find((e) => e.clave === para)?.clave as ClaveEspecie | undefined) ?? null;

  // Marca: solo letras y números (la clave), máximo 10. Una marca que no
  // existe no filtra nada raro: aparece marcada con 0 y se puede quitar.
  const marcasIniciales = (params.marca ?? "")
    .split(",")
    .map((m) => m.toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter(Boolean)
    .slice(0, 10);
  const subNum = Number.parseInt(params.sub ?? "", 10);
  const subInicial = categorias.some((c) => c.id === subNum && c.padre_id !== null) ? subNum : null;

  // `key` fuerza a React a MONTAR un CatalogoCliente nuevo cada vez que la
  // combinación de filtros de la URL cambia, en vez de reutilizar el que ya
  // estaba.
  //
  // POR QUÉ HACE FALTA: CatalogoCliente guarda categoría/especie/búsqueda en
  // useState, sembrado con estas props SOLO en el montaje. Si ya estás en
  // /catalogo?cats=1 y hacés clic en "Juguetes → Para gatos" (otro enlace a
  // la MISMA ruta, distinto querystring), Next.js no desmonta el árbol de
  // cliente: le pasa las props nuevas al componente que ya existe, y el
  // useState —que solo lee su valor inicial una vez— se queda con el filtro
  // viejo. La URL cambia, la lista no. Es el bug que reportó Oscar
  // ("hago clic y no pasa nada") el 04/08/2026.
  //
  // Con esta key, cada combinación de cats/para/c es una identidad de
  // componente distinta a ojos de React: cambiarla equivale a desmontar el
  // viejo y montar uno de cero con las props correctas ya en su useState
  // inicial. Se deja `q` fuera de la key a propósito: escribir en el
  // buscador no debe reiniciar el componente en cada tecla.
  const key = `${idsIniciales.join(",")}|${especieInicial ?? ""}|${params.c ?? ""}|${params.q ?? ""}|${params.ofertas ?? ""}`;

  return (
    <CatalogoCliente
      key={key}
      catalogo={compactarCatalogo(productos)}
      categorias={categorias}
      busquedaInicial={params.q ?? ""}
      categoriaInicial={params.c ?? ""}
      idsIniciales={idsIniciales}
      especieInicial={especieInicial}
      ordenInicial={params.orden === "precio-asc" || params.orden === "precio-desc" || params.orden === "nombre" ? params.orden : "relevancia"}
      disponiblesInicial={params.disponibles === "1"}
      marcasIniciales={marcasIniciales}
      subInicial={subInicial}
      ofertasInicial={params.ofertas === "1"}
    />
  );
}
