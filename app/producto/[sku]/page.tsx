import Link from "next/link";
import SinFoto from "@/components/SinFoto";
import Image from "next/image";
import { notFound } from "next/navigation";
import TarjetaProducto from "@/components/TarjetaProducto";
import { marcaVisible } from "@/lib/marcaVisible";
import BotonAgregar from "@/components/BotonAgregar";
import BotonAvisoDisponibilidad from "@/components/BotonAvisoDisponibilidad";
import BarraCompraMovil from "@/components/BarraCompraMovil";
import FichaAlimento from "@/components/ficha/FichaAlimento";
import { connection } from "next/server";
import { getCategoriasPublico, getProductoPorSkuPublico, getProductosPublico } from "@/lib/data";
import { formatoColones, presentacionVisible, tinteDeSku } from "@/lib/formato";
import { ahorro, enOferta, fechaCorta } from "@/lib/ofertas";
import CuentaRegresiva from "@/components/CuentaRegresiva";
import { negocio, urlWhatsApp, faltante } from "@/lib/negocio";
import { recomendable, TEXTO_CONSULTA } from "@/lib/publicacion";
import { claveVisual, etiquetaVariante, separarTalla, tallasDe } from "@/lib/variantes";
import { tipoPreferencia } from "@/lib/preferencias";
import PreferenciaVariante from "@/components/PreferenciaVariante";

// La ficha se arma en cada visita con la copia de hasta 60 s del catálogo
// (ver "DOS PUERTAS" en lib/data.ts). El precio que se compromete lo vuelven
// a revisar en vivo el carrito y el checkout.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ sku: string }>;
}) {
  const { sku } = await params;
  await connection();
  const producto = await getProductoPorSkuPublico(decodeURIComponent(sku));
  if (!producto) return { title: "Producto no encontrado" };
  // Se prefiere la descripción real del ERP: es texto propio del producto y
  // no una plantilla repetida en 184 páginas, que es lo que Google trata como
  // contenido duplicado. La plantilla queda como respaldo para los productos
  // a los que todavía no se les escribió descripción.
  // En alimentos sin descripción propia, la de la ficha (investigada contra
  // el fabricante) es mejor que la plantilla.
  const propia = producto.descripcion || producto.ficha_alimento?.descripcion_corta || "";
  const descripcion = propia
    ? `${propia} ${formatoColones(producto.precio_venta)}. ` +
      "Retiro en tienda sin costo en Heredia."
    : `${producto.nombre}${presentacionVisible(producto.presentacion) ? ` · ${presentacionVisible(producto.presentacion)}` : ""} — ` +
      `${formatoColones(producto.precio_venta)}. Disponible en AllPetcr.com, ` +
      "con retiro en tienda sin costo.";
  const ruta = `/producto/${encodeURIComponent(producto.sku)}`;
  return {
    title: producto.nombre,
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: {
      type: "website",
      title: `${producto.nombre} | AllPetcr.com`,
      description: descripcion,
      url: ruta,
      ...(producto.imagen ? { images: [{ url: producto.imagen }] } : {}),
    },
  };
}

export default async function ProductoPage({
  params,
}: {
  params: Promise<{ sku: string }>;
}) {
  await connection();
  const { sku } = await params;
  const skuLimpio = decodeURIComponent(sku);

  const [producto, productos, categorias] = await Promise.all([
    getProductoPorSkuPublico(skuLimpio),
    getProductosPublico(),
    getCategoriasPublico(),
  ]);

  if (!producto) notFound();

  const categoria = categorias.find((c) => c.id === producto.categoria_id);

  // Cross-selling: misma categoría, y SOLO lo que se puede comprar hoy.
  // Recomendar un producto agotado gasta el clic de alguien que ya estaba
  // dispuesto a comprar — es el peor momento para hacerle perder el tiempo.
  // Si no alcanzan cuatro disponibles se completa con el resto de la
  // categoría antes que dejar la fila coja.
  // Nunca de la otra especie, y en salud nunca de especie sin identificar
  // (auditoría F4-02): recomendar el collar de gato desde el de perro sugiere
  // que son intercambiables, y eso no está comprobado.
  const mismaCategoria = productos.filter(
    (p) => p.sku !== producto.sku && p.categoria_id === producto.categoria_id && recomendable(producto, p),
  );
  // Tallas (28/10/2026): las otras tallas de este producto no se recomiendan
  // (ya están en el selector de talla), y de un producto con varias tallas
  // se recomienda una sola tarjeta.
  const tallas = tallasDe(producto, productos);
  // Color o talla preferida (11/12/2026): solo donde puede variar.
  // Si cada variante ya dice su color en el nombre («talla S Red Canyon»),
  // los botones ya lo eligen: no se pregunta.
  const colorEnVariantes = tallas.some((t) => separarTalla(t.nombre)?.detalle);
  const preferencia = colorEnVariantes ? null : tipoPreferencia(producto, categorias, tallas.length > 1);
  const claveActual = claveVisual(producto);
  const yaRecomendado = new Set<string>([claveActual]);
  const relacionados = mismaCategoria
    .filter((p) => p.disponible)
    .filter((p) => {
      const k = claveVisual(p);
      if (yaRecomendado.has(k)) return false;
      yaRecomendado.add(k);
      return true;
    })
    .slice(0, 4);

  const url = `${negocio.sitioUrl}/producto/${encodeURIComponent(producto.sku)}`;
  const ficha = producto.ficha_alimento ?? null;
  const descripcionVisible = producto.descripcion || ficha?.descripcion_corta || "";
  const marca = ficha?.marca || producto.marca || "";

  // Product: permite que Google muestre precio y disponibilidad en los
  // resultados. Es lo que diferencia un resultado con datos de uno de texto.
  const ldProducto = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    sku: producto.sku,
    ...(descripcionVisible ? { description: descripcionVisible } : {}),
    // La marca es dato del fabricante (ficha) o del ERP. El GTIN NO se marca
    // todavía: los alimentos tienen en el ERP un código de barras INTERNO, no
    // el EAN del fabricante, y marcar uno interno como GTIN es dato falso.
    ...(marca ? { brand: { "@type": "Brand", name: marca } } : {}),
    // Absoluta: Google necesita resolver la imagen sin depender de la página
    // desde la que se lee el marcado.
    ...(producto.imagen ? { image: new URL(producto.imagen, negocio.sitioUrl).href } : {}),
    // `size` solo si es presentación de venta: marcar "Paquete: 12 / Caja: 216"
    // como talla es marcado incorrecto, y Google lo penaliza o lo descarta.
    ...(presentacionVisible(producto.presentacion)
      ? { size: presentacionVisible(producto.presentacion) }
      : {}),
    ...(categoria ? { category: categoria.nombre } : {}),
    // `mascota` NO se marca: schema.org no tiene una propiedad para la especie
    // destino de un producto, y forzarla dentro de `audience` (que es para
    // públicos humanos) sería marcado incorrecto. Mejor omitirlo que emitir un
    // dato que Google va a descartar o, peor, interpretar mal.
    offers: {
      "@type": "Offer",
      url,
      price: producto.precio_venta,
      priceCurrency: "CRC",
      // Con oferta, Google necesita saber hasta cuándo vale ese precio.
      ...(enOferta(producto) ? { priceValidUntil: producto.oferta.hasta } : {}),
      availability: producto.disponible
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: negocio.nombre },
    },
  };

  const ldMigas = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: negocio.sitioUrl },
      { "@type": "ListItem", position: 2, name: "Catálogo", item: `${negocio.sitioUrl}/catalogo` },
      ...(categoria
        ? [{
            "@type": "ListItem", position: 3, name: categoria.nombre,
            // Por id, no por nombre: el filtro por nombre depende de que dos
            // archivos escriban igual, y esa fragilidad ya rompió la
            // navegación una vez (ver lib/navegacion.ts).
            item: `${negocio.sitioUrl}/catalogo?cats=${categoria.id}`,
          }]
        : []),
      { "@type": "ListItem", position: categoria ? 4 : 3, name: producto.nombre, item: url },
    ],
  };

  // Una consulta directa debe identificar el artículo sin obligar a quien
  // atiende WhatsApp a adivinar cuál de los productos con nombre parecido es.
  // Es una consulta, no un pedido ni una reserva: stock y total se confirman
  // siempre por el canal habitual.
  const consulta = producto.solo_consulta ? TEXTO_CONSULTA[producto.solo_consulta] : null;
  const consultaWa = urlWhatsApp(
    [
      consulta?.mensaje ?? "Hola, quiero consultar por este producto:",
      `Producto: ${producto.nombre}`,
      `Código: ${producto.sku}`,
      `Precio mostrado: ${formatoColones(producto.precio_venta)}`,
      `Enlace: ${url}`,
    ].join("\n"),
  );

  // Ficha sin descripción (27/10/2026: ~46 % del catálogo). En vez de dejar
  // un hueco, se dice la verdad —la descripción todavía no está— y se ofrece
  // lo que sí podemos dar ya: medidas, material y fotos reales del producto
  // en tienda, por WhatsApp. No se inventa ningún dato. Desaparece solo en
  // cuanto el ERP tenga descripción. Los alimentos con ficha no lo muestran.
  const sinDescripcion = !descripcionVisible && !ficha;
  const detallesWa = sinDescripcion
    ? urlWhatsApp(
        [
          "Hola, ¿me pueden mandar medidas, material y fotos reales de este producto?",
          `Producto: ${producto.nombre}`,
          `Código: ${producto.sku}`,
          `Enlace: ${url}`,
        ].join("\n"),
      )
    : "";

  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ldProducto).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ldMigas).replace(/</g, "\\u003c") }} />

      <div className="mx-auto max-w-contenido px-6 pt-6">
        <nav aria-label="Ruta" className="text-xs text-navy-400">
          <Link href="/" className="rounded hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500">Inicio</Link>
          <span className="px-2" aria-hidden="true">/</span>
          <Link href="/catalogo" className="rounded hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500">Catálogo</Link>
          {categoria && (
            <>
              <span className="px-2" aria-hidden="true">/</span>
              <Link
                href={`/catalogo?cats=${categoria.id}`}
                className="rounded hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
              >
                {categoria.nombre}
              </Link>
            </>
          )}
        </nav>
      </div>

      <article className="mx-auto grid max-w-contenido gap-7 px-4 py-5 sm:gap-12 sm:px-6 sm:py-10 lg:grid-cols-2">
        {/* object-contain y fondo blanco: la foto del catálogo es apaisada
            (300x231) y este marco es cuadrado. Con object-cover el navegador
            la ampliaba hasta llenar y le cortaba los costados, que en la
            ficha del producto es justo donde suele estar la medida o la
            variante de color. Mejor verla completa con aire a los lados. */}
        {/* "relative" es obligatorio acá: <Image fill> se posiciona contra
            el ancestro posicionado más cercano. Sin esta clase no tenía
            ninguno, así que la foto se anclaba contra un elemento mucho más
            grande arriba en la página, se salía del recuadro y tapaba el
            precio y el botón (reportado por Oscar, 17/08/2026). El mismo
            patrón en TarjetaProducto.tsx sí tenía "relative" — por eso ahí
            nunca se rompió. */}
        <div
          className={`relative grid aspect-square place-items-center overflow-hidden rounded-card ${
            producto.imagen ? "marco-foto" : tinteDeSku(producto.sku)
          }`}
        >
          {producto.imagen ? (
            <Image
              src={producto.imagen}
              alt={producto.nombre}
              fill
              priority
              sizes="(max-width: 1024px) 90vw, 45vw"
              className="object-contain p-[6%]"
            />
          ) : (
<SinFoto tamano="ficha" />
          )}
        </div>

        <div className="lg:py-4">
          {(categoria || marcaVisible(producto)) && (
            <p className="text-label uppercase text-dorado-700">
              {[marcaVisible(producto), categoria?.nombre].filter(Boolean).join(" · ")}
            </p>
          )}
          <h1 className="mt-2 font-display text-headline leading-tight text-navy-500">
            {producto.nombre}
          </h1>
          {presentacionVisible(producto.presentacion) && (
            <p className="mt-2 text-sm text-navy-400">
              {presentacionVisible(producto.presentacion)}
            </p>
          )}
          {producto.mascota && (
            <p className="mt-2 text-sm text-navy-400">
              Para: <span className="font-medium text-navy-500">{producto.mascota}</span>
            </p>
          )}

          {/* La descripción va ARRIBA del precio, no enterrada al final: es
              lo que responde "¿es esto lo que busco?", y esa pregunta viene
              antes que "¿cuánto cuesta?". El texto sale del ERP
              (Producto.descripcion), así que corregirlo no exige desplegar
              el sitio. */}
          {descripcionVisible && (
            <p className="mt-5 max-w-prose text-[15px] font-light leading-relaxed text-navy-400">
              {descripcionVisible}
            </p>
          )}
          {sinDescripcion && detallesWa && (
            <div className="mt-5 max-w-prose rounded-card border border-crema-400 bg-crema-100 px-4 py-3.5 text-sm leading-relaxed text-navy-400">
              <p>
                Todavía estamos completando la descripción de este producto.
                ¿Querés saber medidas, material o verlo en fotos reales? Te lo
                mandamos por WhatsApp.
              </p>
              <a
                href={detallesWa}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex min-h-11 items-center font-medium text-navy-500 underline decoration-navy-200 underline-offset-4 hover:decoration-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
              >
                Pedir detalles y fotos por WhatsApp
              </a>
            </div>
          )}

          {tallas.length > 1 && (
            <div className="mt-6">
              <p className="text-sm text-navy-400">
                Talla: <span className="font-medium text-navy-500">{etiquetaVariante(producto.nombre)}</span>
              </p>
              {/* Cada talla es su propia página (su código y precio): elegir
                  una talla es ir a esa página. Las agotadas se ven tachadas
                  pero se pueden abrir, para pedir el aviso de disponibilidad. */}
              <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Tallas disponibles">
                {tallas.map((t) => {
                  const actual = t.sku === producto.sku;
                  const talla = etiquetaVariante(t.nombre);
                  return (
                    <li key={t.sku}>
                      <Link
                        href={`/producto/${encodeURIComponent(t.sku)}`}
                        aria-current={actual ? "page" : undefined}
                        aria-label={`Talla ${talla}${t.disponible ? "" : ", sin existencias"}`}
                        className={`inline-flex h-11 min-w-11 items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2 ${
                          actual
                            ? "border-navy-500 bg-navy-500 text-crema-100"
                            : t.disponible
                              ? "border-crema-500 bg-white text-navy-500 hover:border-navy-500"
                              : "border-crema-400 bg-crema-100 text-navy-300 line-through"
                        }`}
                      >
                        {talla}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {enOferta(producto) ? (
            <div className="mt-7">
              {/* Oferta (04/11/2026): precio final, precio de antes tachado,
                  ahorro y vigencia a la vista — lo que revisa el MEIC. */}
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-[30px] font-bold text-orange-700">{formatoColones(producto.precio_venta)}</span>
                <span className="text-lg text-navy-300 line-through"><span className="sr-only">Antes </span>{formatoColones(producto.precio_antes)}</span>
              </p>
              <p className="mt-2 inline-block rounded-lg bg-orange-50 px-3 py-1.5 text-sm font-bold text-orange-800">
                Ahorrás {formatoColones(ahorro(producto))} ({producto.oferta.pct} %)
              </p>
              <div className="mt-3 max-w-prose rounded-card border border-dashed border-orange-300 px-4 py-3 text-sm leading-relaxed text-orange-900">
                <strong>{producto.oferta.nombre}:</strong> válido hasta el {fechaCorta(producto.oferta.hasta)} o hasta
                agotar existencias. Mismo precio en la tienda y en línea.
                <CuentaRegresiva hasta={producto.oferta.hasta} />
              </div>
            </div>
          ) : (
            <p className="mt-7 text-[30px] font-medium text-navy-500">
              {formatoColones(producto.precio_venta)}
            </p>
          )}
          <p className="mt-1.5 text-[13px] text-navy-400">
            IVA incluido · Pagás con SINPE Móvil, tarjeta (link seguro Greenpay) o efectivo al confirmar tu pedido
          </p>

          {/* El estado no se comunica SOLO por color (WCAG 1.4.1): el punto
              acompaña al texto, no lo sustituye. Y no usa el dorado de marca:
              mezclar el color de identidad con el de estado hace que ninguno
              de los dos signifique nada. */}
          <p className="mt-3 flex items-center gap-2 text-sm">
            {producto.disponible ? (
              <>
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-600"
                  aria-hidden="true"
                />
                <span className="text-navy-400">Hay en existencia</span>
              </>
            ) : (
              <>
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-navy-200"
                  aria-hidden="true"
                />
                <span className="text-navy-400">Sin existencias por el momento</span>
              </>
            )}
          </p>

          {/* Venta con consulta previa (lib/publicacion.ts): el motivo se
              dice en la ficha, no se descubre en el checkout. */}
          {consulta && producto.disponible && (
            <p className="mt-6 max-w-prose rounded-card border border-dorado-300 bg-dorado-50 px-4 py-3 text-sm leading-relaxed text-dorado-900">
              {consulta.aviso}
            </p>
          )}

          {preferencia && producto.disponible && !consulta && (
            <PreferenciaVariante sku={producto.sku} tipo={preferencia} />
          )}

          <div id="acciones-compra" className="mt-6 grid gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3 [&>*]:justify-center [&>*]:text-center">
            {/* Un agotado no se compra: el botón de aviso REEMPLAZA al de
                comprar, no convive con uno deshabilitado al lado. */}
            {consulta && producto.disponible ? (
              consultaWa ? (
                <a
                  href={consultaWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-navy-500 px-8 py-3.5 text-sm font-medium text-crema-100 transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
                >
                  {consulta.boton}
                </a>
              ) : null
            ) : producto.disponible ? (
              <BotonAgregar producto={producto} />
            ) : (
              <BotonAvisoDisponibilidad producto={producto} />
            )}
            {!(consulta && producto.disponible) && !faltante(negocio.whatsapp) && consultaWa && (
              <a
                href={consultaWa}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-crema-500 px-8 py-3.5 text-sm font-medium text-navy-400 transition-colors hover:border-navy-300 hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
              >
                ¿Dudas? Preguntanos
              </a>
            )}
          </div>

          {/* Franja de confianza (17/11/2026): lo que pregunta quien no
              conoce la tienda, junto al botón y no al final de la página. */}
          <ul className="mt-6 grid gap-3 rounded-card bg-crema-100 p-4 text-[13.5px] leading-snug text-navy-500 sm:grid-cols-3 sm:gap-4">
            <li className="flex items-start gap-2.5">
              <IconoConfianza tipo="tienda" />
              <span>{producto.disponible ? "Retiro gratis en la tienda" : "Tienda física en Heredia"}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconoConfianza tipo="envio" />
              <span>Te llega hoy en Heredia si pedís antes de las 4 p.m.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconoConfianza tipo="pago" />
              <span>SINPE Móvil, tarjeta o efectivo al confirmar</span>
            </li>
          </ul>
          <p className="mt-2.5 text-xs leading-relaxed text-navy-400">{negocio.entrega.resto}.</p>

          <dl className="mt-10 divide-y divide-crema-400 border-t border-crema-400 text-sm">
            <div className="flex justify-between py-3">
              <dt className="text-navy-400">Código</dt>
              <dd className="text-navy-400">{producto.sku}</dd>
            </div>
            {presentacionVisible(producto.presentacion) && (
              <div className="flex justify-between py-3">
                <dt className="text-navy-400">Presentación</dt>
                <dd className="text-navy-400">
                  {presentacionVisible(producto.presentacion)}
                </dd>
              </div>
            )}
            {producto.mascota && (
              <div className="flex justify-between py-3">
                <dt className="text-navy-400">Para</dt>
                <dd className="text-navy-400">{producto.mascota}</dd>
              </div>
            )}
            <div className="flex justify-between py-3">
              <dt className="text-navy-400">Retiro en tienda</dt>
              <dd className="text-navy-400">Sin costo</dd>
            </div>
          </dl>
        </div>
      </article>

      {/* Ficha de alimento (26/09/2026): beneficios, "ideal para" y la
          información técnica plegada. Solo en alimentos con ficha publicada
          en el ERP; el resto de los productos no cambia. */}
      {ficha && <FichaAlimento ficha={ficha} presentacion={presentacionVisible(producto.presentacion)} />}

      {relacionados.length > 0 && (
        <section className="mx-auto max-w-contenido px-6 pb-20">
          <h2 className="mb-8 font-display text-headline text-navy-500">
            También te puede servir
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relacionados.map((p) => (
              <TarjetaProducto key={p.sku} producto={p} categoria={categoria?.nombre} tallas={tallasDe(p, productos)} />
            ))}
          </div>
        </section>
      )}

      <BarraCompraMovil
        producto={producto}
        idAcciones="acciones-compra"
        consulta={consulta && consultaWa ? { href: consultaWa, texto: consulta.botonCorto } : null}
      />
      {/* Espacio para que la barra fija no tape el final de la página. */}
      {producto.disponible && <div className="h-20 lg:hidden" aria-hidden="true" />}
    </>
  );
}

/** Íconos de la franja de confianza: trazo navy, sin relleno. */
function IconoConfianza({ tipo }: { tipo: "tienda" | "envio" | "pago" }) {
  const trazo = {
    tienda: "M3 9.5 4.5 4h15L21 9.5M3 9.5h18M3 9.5V20h18V9.5M9 20v-6h6v6",
    envio: "M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM17 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    pago: "M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Zm-3.5 9 2.5 2.5 4.5-5",
  }[tipo];
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 text-dorado-700" aria-hidden="true">
      <path d={trazo} />
    </svg>
  );
}
