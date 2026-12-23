import Link from "next/link";
import Image from "next/image";
import PortadaRotativa from "@/components/inicio/PortadaRotativa";
import PortadaTienda from "@/components/inicio/PortadaTienda";
import CarruselProductos from "@/components/inicio/CarruselProductos";
import PortadaPaseo from "@/components/inicio/PortadaPaseo";
import CategoriasConFoto from "@/components/inicio/CategoriasConFoto";
import TiendaFisica from "@/components/inicio/TiendaFisica";
import Marcas from "@/components/inicio/Marcas";
import Comunidad from "@/components/inicio/Comunidad";
import BandaManada from "@/components/manada/BandaManada";
import { regaliaVigente } from "@/lib/regaliaPublica";
import HeroCampana from "@/components/campana/HeroCampana";
import BandaCampana from "@/components/campana/BandaCampana";
import { leerCampana } from "@/lib/campanaServidor";
import { CAMPANA_IMPRESA, estadoCampana } from "@/lib/campana";
import { ESPECIES, esParaEspecie, hrefEspecie, hrefCats, idsRama, RAICES_ALIMENTO } from "@/lib/navegacion";
import { puntajeFicha } from "@/lib/publicacion";
import { armarVitrina, rangoMarca } from "@/lib/vitrina";
import { connection } from "next/server";
import { getCategoriasPublico, getProductosPublico } from "@/lib/data";
import { negocio, urlWhatsApp } from "@/lib/negocio";
export const metadata = { alternates: { canonical: "/" } };

/**
 * INICIO — rediseño del 26/09/2026
 *
 * ── EL ORDEN
 *   1. Hero de campaña        una foto, una frase, un botón
 *   2. Perros · Gatos · Alim.  ¿para quién comprás? (tres piezas con foto)
 *   3. Nuestros favoritos      temas y marcas destacadas, con existencia (12/12)
 *   3b. La manada (14/10/2026) invitación con el regalo de bienvenida
 *   4. Banda lifestyle         la pausa: para qué se compra
 *   (5. Comprar por actividad: retirada el 17/11/2026, ver abajo)
 *   6. Cómo comprar            la mecánica sin pago en línea, en una franja
 *   7. La tienda física        dirección, horario, retiro, cómo llegar
 *   8. Marcas / Comunidad      listas, pero apagadas hasta tener datos reales
 *
 * ── QUÉ CAMBIÓ Y POR QUÉ
 * La portada anterior ("la fachada iluminada", 17/08/2026) se organizaba en
 * bandas navy que abrían y cerraban la página. Funcionaba como identidad,
 * pero se leía como tienda en línea tradicional: mucho azul, mucha caja, y
 * el producto en tercer lugar. El brief del rediseño pide lo contrario:
 * blanco y crema como aire, navy y dorado como acento, fotografía grande y
 * poco texto. El navy sigue siendo la tinta de todo el sitio y el pie sigue
 * siendo la banda oscura de cierre.
 *
 * ── QUÉ SE MANTIENE A PROPÓSITO
 * - Los conteos reales en cada entrada ("159 productos"): una entrada sin
 *   conteo pide un clic a ciegas, y uno escrito a mano miente en cuanto
 *   cambia el inventario. Ahora van chicos, pero van.
 * - "Cómo comprar": sin pasarela de pago, quien no entiende la mecánica
 *   asume que la tienda está rota. Se compactó, no se quitó.
 * - La vitrina: destacados elegidos en el ERP primero, y el resto repartido
 *   por categoría sin nombres repetidos (lib/vitrina.ts).
 *
 * ── QUÉ NO SE INVENTÓ
 * El brief proponía "Lo nuevo en AllPet", marcas y comunidad. El ERP no
 * tiene fecha de ingreso (llamarlo "nuevo" sería mentir: se tituló "En la
 * tienda hoy", que sí es verdad porque solo se publica lo que hay), ni campo
 * de marca, ni hay fotos de clientes. Marcas y Comunidad quedan listas y se
 * encienden solas desde lib/contenidoInicio.ts.
 */

const pasos = [
  { n: "1", titulo: "Elegí tus productos", texto: "Sin crear cuenta. Aceptamos SINPE Móvil, tarjeta y efectivo." },
  { n: "2", titulo: "Te escribimos por WhatsApp", texto: "Confirmamos que hay y el total antes de que pagués." },
  { n: "3", titulo: "Te llega o lo recogés", texto: "Entrega hoy en Heredia si pedís antes de las 4 p.m. Al resto del país, por Uber Flash o Correos de Costa Rica. O retiro gratis en la tienda." },
];

/** Categorías con foto (17/11/2026): nombre corto para la fila de la portada
 *  (el nombre completo sigue en el catálogo y el menú) y el orden en que se
 *  muestran: primero lo que más se compra. Una raíz nueva del ERP que no esté
 *  aquí aparece al final con su nombre completo. */
const NOMBRE_CORTO: Record<string, string> = {
  Alimento: "Alimento seco y húmedo",
  "Snacks y premios": "Snacks",
  "Comederos y bebederos": "Comederos",
  "Arena y sanitarios": "Arena",
  "Higiene y aseo": "Higiene",
  "Ropa y accesorios": "Ropa",
  "Rascadores y muebles": "Rascadores",
  "Salud y cuidado": "Salud",
  "Adornos y decoración": "Adornos",
  Descanso: "Camas",
};
const ORDEN_CATEGORIAS = [
  "Alimento", "Snacks y premios", "Juguetes", "Paseo", "Descanso", "Higiene y aseo",
  "Arena y sanitarios", "Comederos y bebederos", "Ropa y accesorios", "Rascadores y muebles",
  "Salud y cuidado", "Transporte", "Adornos y decoración", "Acuario",
];

/** Fotos de las tres entradas grandes. Criterio (docs/DIRECCION-DE-ARTE.md):
 *  el animal relajado o jugando, nunca sometido a un procedimiento.
 *  Alimentos usa alimentos.jpg (bolsas de alimento con sus platos), aportada
 *  por Oscar el 26/09/2026. Archivo con nombre nuevo a propósito: Cloudflare
 *  guarda 30 días las imágenes optimizadas por URL, y reemplazar
 *  alimento.jpg con el mismo nombre dejaría a parte de los visitantes viendo
 *  la anterior. La foto del hero es otra: portada/allpet-fachada-heredia.jpg. */
const FOTOS_ESPECIE: Record<string, { imagen: string; posicion: string }> = {
  perro: { imagen: "/categorias/juguetes.jpg", posicion: "68% 40%" },
  gato: { imagen: "/categorias/gato.jpg", posicion: "40% 55%" },
};

export default async function HomePage() {
  // Se arma en cada visita (nunca en la compilación, que no tiene ERP), pero
  // con la copia compartida del catálogo: ver "DOS PUERTAS" en lib/data.ts.
  await connection();
  const [productos, categorias, regalia, campana] = await Promise.all([
    getProductosPublico(), getCategoriasPublico(), regaliaVigente(), leerCampana(),
  ]);
  // Navidad AllPet 2026: el QR de la tarjeta lleva a esta portada.
  const estadoNavidad = estadoCampana(campana);

  const disponibles = productos.filter((p) => p.disponible);
  const nombrePorId = new Map(categorias.map((c) => [c.id, c.nombre]));

  /** Productos con existencia en la rama de cualquiera de estas categorías
   *  raíz, contados una sola vez. */
  const contarRamas = (ids: number[]) => {
    const rama = new Set(ids.flatMap((id) => idsRama(categorias, id)));
    return disponibles.filter((p) => p.categoria_id !== null && rama.has(p.categoria_id)).length;
  };
  const idsPorNombre = (nombres: string[]) =>
    categorias.filter((c) => c.padre_id === null && nombres.includes(c.nombre)).map((c) => c.id);

  // ── LAS TRES ENTRADAS. Conteo calculado, nunca escrito a mano.
  const especies = ESPECIES.map((e) => ({
    clave: e.clave,
    titulo: e.label,
    href: hrefEspecie(e.clave),
    total: disponibles.filter((p) => esParaEspecie(p.mascota, e.clave)).length,
    ...FOTOS_ESPECIE[e.clave],
  }));
  const idsAlimento = idsPorNombre(RAICES_ALIMENTO);
  const totalAlimento = contarRamas(idsAlimento);
  const entradas = [
    ...especies,
    // Alimentos solo aparece si hay alimento con existencia: una entrada que
    // lleva a una lista vacía promete algo que no hay.
    ...(totalAlimento > 0
      ? [{ clave: "alimento", titulo: "Todo en alimentos", href: hrefCats(idsAlimento), total: totalAlimento, imagen: "/categorias/alimentos.jpg", posicion: "50% 60%" }]
      : []),
  ].filter((e) => e.total > 0);

  // ── CATEGORÍAS CON FOTO (17/11/2026). La foto es la de un producto real
  // de cada categoría: primero los destacados del ERP y los que tienen marca
  // (sus fotos son las oficiales, con fondo limpio), después la ficha más
  // completa. Reemplaza a «¿Cuál es el plan hoy?»: mostraba seis actividades
  // con ícono; esta fila muestra todas las categorías con un producto de
  // verdad, y la portada queda una pantalla más corta en el celular.
  const posicion = (nombre: string) => {
    const i = ORDEN_CATEGORIAS.indexOf(nombre);
    return i < 0 ? 99 : i;
  };
  const categoriasFoto = categorias
    .filter((c) => c.padre_id === null)
    .map((c) => {
      const rama = new Set(idsRama(categorias, c.id));
      const enRama = disponibles.filter((p) => p.categoria_id !== null && rama.has(p.categoria_id));
      // Desde el 12/12 las marcas destacadas (lib/vitrina.ts) ponen la foto
      // de la categoría antes que cualquier otra marca.
      const puntos = (p: (typeof enRama)[number]) =>
        (p.destacado_home ? 20 : 0) + (rangoMarca(p) >= 0 ? 10 : 0) +
        ((p.marca ?? "").trim() ? 3 : 0) + puntajeFicha(p);
      const elegido = enRama
        .filter((p) => p.imagen)
        .sort((a, b) => puntos(b) - puntos(a) || b.precio_venta - a.precio_venta)[0];
      return {
        id: c.id, nombre: NOMBRE_CORTO[c.nombre] ?? c.nombre, href: hrefCats([c.id]),
        total: enRama.length, imagen: elegido?.imagen ?? null, orden: posicion(c.nombre),
      };
    })
    .filter((c) => c.total > 0)
    .sort((a, b) => a.orden - b.orden);

  const idsPaseo = idsPorNombre(["Paseo"]);

  // LA VITRINA — destacados a mano desde el ERP (`destacado_home`, en el
  // orden de `orden_home`) y, si no alcanzan, relleno automático repartido
  // por categoría y sin nombres repetidos. Toda la lógica y su porqué viven
  // en lib/vitrina.ts.
  //
  // Ocho, no doce (26/09/2026): dos filas de cuatro en escritorio. Una
  // tercera fila convertía la portada en el catálogo.
  const idsJuguetes = new Set(idsPorNombre(["Juguetes"]).flatMap((id) => idsRama(categorias, id)));
  const vitrina = armarVitrina(disponibles, 16, {
    idsJuguetes,
    idsAlimento: new Set(idsAlimento.flatMap((id) => idsRama(categorias, id))),
  });
  const marcasVitrina = [...new Set(vitrina.filter((p) => rangoMarca(p) >= 0).map((p) => (p.marca ?? "").trim()))];

  // Acceso a WhatsApp desde la primera pantalla: en el celular, el del
  // encabezado queda dentro del menú (auditoría F13-04).
  const consultaWa = urlWhatsApp("Hola, les escribo desde allpetcr.com");

  const enlaceSecundario =
    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded text-sm font-medium text-navy-500 underline decoration-crema-500 underline-offset-[6px] transition-colors hover:decoration-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500";

  return (
    <>
      {/* ── 0+1. PORTADA ROTATIVA (12/12/2026, pedido de Oscar) ────────────
          El sorteo y la tienda en un solo bloque que cambia cada 5 s
          (components/inicio/PortadaRotativa.tsx). Antes eran dos bloques
          seguidos —uno crema y otro navy de pantalla completa— y los
          productos quedaban a dos pantallas y media. Desde el 12/12 (revisión
          del sitio) la tienda va PRIMERO: quien entra tiene que ver qué es
          AllPet; el sorteo sigue en la franja roja de arriba y en la segunda
          vista. */}
      <PortadaRotativa
        etiquetas={["la tienda", ...(estadoNavidad !== "ninguna" ? ["el sorteo de Navidad"] : []), "el paseo"]}
        vistas={[
          <PortadaTienda key="tienda" consultaWa={consultaWa} prioridad />,
          ...(estadoNavidad !== "ninguna"
            ? [<HeroCampana key="sorteo" estado={estadoNavidad} enPortada
                sorteoEn={campana.erp?.sorteo_en ?? CAMPANA_IMPRESA.sorteo} />]
            : []),
          <PortadaPaseo key="paseo" href={idsPaseo.length ? hrefCats(idsPaseo) : "/catalogo"} />,
        ]}
      />

      {/* ── 1b. FRANJA DE CONFIANZA (12/12/2026, revisión del sitio) ────────
          Fija debajo de la portada rotativa: quien llega por primera vez ve
          por qué comprarle a AllPet aunque no espere la segunda lámina. La
          promesa de entrega sale de lib/negocio.ts, igual que en todo el sitio. */}
      <section aria-label="Por qué comprarnos" className="border-t border-crema-300 bg-crema-50">
        <ul className="mx-auto grid max-w-contenido gap-x-8 gap-y-1.5 px-4 py-3 text-[13px] leading-snug text-navy-500 sm:grid-cols-3 sm:gap-y-2.5 sm:py-4 sm:px-6 sm:text-[13.5px]">
          {[
            { t: `${negocio.entrega.corta} si pedís antes de las 4 p.m.`, extra: "" },
            // La dirección solo en compu: en el celular alarga la franja.
            { t: "Retiro gratis en la tienda", extra: `: ${negocio.direccion.linea}` },
            { t: "Pagás al confirmar: SINPE Móvil, tarjeta o efectivo", extra: "" },
          ].map(({ t, extra }) => (
            <li key={t} className="flex items-start gap-2">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-dorado-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
              <span>{t}{extra && <span className="hidden sm:inline">{extra}</span>}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── 2. ¿QUÉ ANDÁS BUSCANDO? (12/12/2026) ───────────────────────────
          Un solo bloque: Perros y Gatos como botones y debajo todas las
          categorías con foto. Antes había además tres fotos grandes
          (Perros, Gatos, Alimentos) que repetían lo mismo. */}
      <section className="border-t border-crema-300 bg-white">
        <div className="mx-auto max-w-contenido px-4 py-8 sm:px-6 sm:py-10 lg:py-14">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:gap-y-4">
            <h2 className="font-display text-seccion text-navy-500">¿Qué andás buscando?</h2>
            <div className="flex flex-wrap gap-2">
              {entradas.map((e) => (
                <Link key={e.clave} href={e.href}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-crema-400 bg-white px-4 text-[13px] font-medium sm:h-11 sm:gap-2 sm:px-5 sm:text-sm text-navy-500 transition-colors hover:border-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2">
                  {e.titulo}
                  <span className="hidden text-xs font-normal tabular-nums text-navy-400 sm:inline">{e.total}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="mt-6 sm:mt-8">
            <CategoriasConFoto categorias={categoriasFoto} />
          </div>
        </div>
      </section>

      {/* ── 3. EN LA TIENDA HOY ─────────────────────────────────────────── */}
      {vitrina.length > 0 && (
        <section className="bg-crema-100">
          <div className="mx-auto max-w-contenido px-4 py-9 sm:px-6 sm:py-20 lg:py-28">
            <div className="mb-5 flex items-end justify-between gap-6 sm:mb-8 lg:mb-10">
              <div>
                <h2 className="font-display text-seccion text-navy-500">Nuestros favoritos</h2>
                <p className="mt-2 hidden text-sm font-light text-navy-400 sm:block">
                  Coches, ropa navideña, juguetes y lo mejor para gatos
                  {marcasVitrina.length ? `, de marcas como ${marcasVitrina.slice(0, 3).join(", ")}` : ""}. Todo disponible hoy.
                </p>
              </div>
              <Link href="/catalogo" className={`hidden sm:inline-flex ${enlaceSecundario}`}>
                Ver todo el catálogo
              </Link>
            </div>
            <CarruselProductos productos={vitrina} nombrePorId={nombrePorId} />
            {/* Al terminar la vitrina, el acceso a todo el catálogo (14/12/2026,
                pedido de Oscar): a todo lo ancho en el celular, centrado en compu. */}
            <div className="mt-8 flex justify-center sm:mt-12">
              <Link href="/catalogo"
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-navy-500 px-8 text-sm font-medium text-white transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2 sm:w-auto sm:text-[15px]">
                Ver todos los productos
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ── 3b. LA MANADA ───────────────────────────────────────────────────
          Después de ver producto y antes de la pausa: quien llegó hasta acá
          ya se interesó, y es el momento de ofrecerle el regalo. */}
      {estadoNavidad === "abierta" ? (
        <BandaCampana zonas={campana.erp?.envio_gratis?.zonas ?? []} />
      ) : (
        <BandaManada porcentaje={regalia?.activa && regalia.porcentaje ? regalia.porcentaje : null}
          sinAlimentos={!!regalia?.excluye_alimentos} />
      )}

      {/* ── 4. BANDA LIFESTYLE: desde el 12/12/2026 es la tercera vista de la
          portada rotativa (PortadaPaseo), a pedido de Oscar. */}

      {/* ── 6. CÓMO COMPRAR ─────────────────────────────────────────────────
          Responde "no veo botón de pagar, ¿cómo compro?". Una tienda sin
          pasarela tiene que explicar su mecánica o el visitante asume que
          está rota. Franja compacta: tres pasos en una línea. */}
      <section className="border-t border-crema-300">
        <div className="mx-auto grid max-w-contenido gap-5 px-4 py-9 sm:gap-8 sm:px-6 sm:py-14 lg:grid-cols-[1fr_3fr] lg:items-start lg:gap-16 lg:py-16">
          <div>
            <h2 className="font-display text-headline text-navy-500">Comprar es fácil</h2>
            <Link href="/envios" className={`mt-1 ${enlaceSecundario}`}>
              Envíos y retiro
            </Link>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3 sm:gap-8">
            {pasos.map((p) => (
              <li key={p.n} className="flex gap-3 sm:gap-4">
                <span className="w-6 shrink-0 font-display text-[1.7rem] leading-none text-dorado-700 sm:w-auto sm:text-headline" aria-hidden="true">
                  {p.n}
                </span>
                <div>
                  <h3 className="text-[15px] font-medium text-navy-500">{p.titulo}</h3>
                  <p className="mt-1 text-sm font-light leading-relaxed text-navy-400">{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── 7. LA TIENDA FÍSICA ── 8. MARCAS / COMUNIDAD (apagadas) ───── */}
      <TiendaFisica />
      <Marcas />
      <Comunidad />
    </>
  );
}
