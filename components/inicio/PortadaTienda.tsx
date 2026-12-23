import Image from "next/image";
import Link from "next/link";
import { Flecha } from "./BloqueEditorial";

/**
 * Vista «tienda» de la portada (12/12/2026). Antes era un bloque navy de
 * pantalla completa; ahora es claro, como la vista del sorteo, para que al
 * rotar no salte de un fondo oscuro a uno claro. La foto es la fachada real
 * del local (pedido de Oscar del 27/10: «lo que más quiero es la confianza
 * del cliente»).
 *
 * Aquí está el único h1 de la página (copy aprobado el 26/09/2026).
 */
export default function PortadaTienda({ consultaWa, prioridad = false }: { consultaWa: string | null; prioridad?: boolean }) {
  return (
    <div className="bg-white">
      <div className="mx-auto grid max-w-contenido items-center gap-4 px-4 pb-10 pt-4 sm:gap-5 sm:px-6 sm:pb-16 sm:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:py-14">
        <div className="relative order-1 aspect-[2/1] overflow-hidden rounded-2xl bg-navy-500 lg:order-2 lg:aspect-[16/10]">
          <Image
            src="/portada/allpet-fachada-heredia.jpg"
            alt="Fachada de la tienda AllPetcr.com en Heredia: rótulo azul con el logo y vitrina con ropa, juguetes, camas, rascadores y alimento para perros y gatos"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            // Sin sorteo es lo primero que se ve (elemento LCP).
            preload={prioridad}
            fetchPriority={prioridad ? "high" : "auto"}
            className="object-cover object-[50%_30%]"
          />
        </div>

        <div className="order-2 lg:order-1">
          <p className="hidden text-label font-medium uppercase tracking-[0.16em] text-dorado-700 sm:block">
            Tienda de perros y gatos · Heredia
          </p>
          <h1 className="font-display text-[1.7rem] leading-[1.08] text-navy-500 sm:mt-3 sm:text-[3rem] lg:text-[3.6rem]">
            Ellos marcan el plan. <span className="block text-navy-400">Nosotros te lo llevamos.</span>
          </h1>
          {/* En celular dice la promesa completa (entrega + retiro gratis):
              la versión anterior solo mencionaba una y dejaba a oscuras el
              beneficio de recoger sin costo. */}
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-navy-400 sm:hidden">
            Entrega hoy en Heredia si pedís antes de las 4 p.m., o retiralo gratis en tienda.
          </p>
          <p className="mt-4 hidden max-w-md text-[17px] leading-relaxed text-navy-400 sm:block">
            Cientos de productos de marcas como Hill&apos;s, NutriSource, Ruffwear y Zee.Dog. Pedí antes de las
            4 p.m. y te llega hoy en Heredia, o retiralo gratis en la tienda.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-6 sm:gap-x-7">
            <Link
              href="/catalogo"
              className="inline-flex items-center gap-2.5 rounded-full bg-navy-500 px-6 py-3 text-sm sm:px-7 sm:py-3.5 font-medium text-white transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
            >
              Comprar ahora
              <Flecha className="h-4 w-4" />
            </Link>
            {consultaWa && (
              <a
                href={consultaWa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-crema-400 bg-white px-4 text-sm font-medium text-navy-500 transition-colors hover:border-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 sm:border-0 sm:bg-transparent sm:px-0 sm:underline sm:decoration-crema-500 sm:underline-offset-[6px] sm:hover:decoration-navy-500"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#25D366] sm:text-navy-500" aria-hidden="true">
                  <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 20.5l1.6-4.6A8.4 8.4 0 1 1 21 11.5Z" />
                </svg>
                <span className="sm:hidden">WhatsApp</span>
                <span className="hidden sm:inline">Preguntanos por WhatsApp</span>
              </a>
            )}
            <Link
              href="#tienda"
              className="hidden min-h-11 sm:inline-flex items-center rounded text-sm font-medium text-navy-500 underline decoration-crema-500 underline-offset-[6px] hover:decoration-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
            >
              Cómo llegar a la tienda
            </Link>
          </div>
          {/* Métodos de pago a la vista desde el primer bloque: antes solo se
              descubrían al final del checkout («tarjeta» solo aparecía tras
              armar el pedido). Texto igual al que confirma el checkout. */}
          <p className="mt-3 text-[13px] leading-snug text-navy-400">
            Pagás al confirmar por <strong className="font-medium text-navy-500">SINPE Móvil, tarjeta</strong> (link seguro) o <strong className="font-medium text-navy-500">efectivo</strong>. IVA incluido.
          </p>
        </div>
      </div>
    </div>
  );
}
