"use client";

import Link from "next/link";
import AvisoBarra from "@/components/manada/AvisoBarra";
import AvisoCampanaBarra from "@/components/campana/AvisoCampanaBarra";
import type { EstadoCampana } from "@/lib/campana";
import { fechaCorta, HREF_OFERTAS, type ResumenOfertas } from "@/lib/ofertas";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCarrito } from "@/lib/carrito";
import Marca from "./Marca";
import IconoCategoria from "./IconoCategoria";
import { negocio, urlWhatsApp } from "@/lib/negocio";
import type { SeccionNav } from "@/lib/navegacion";

/**
 * ENCABEZADO
 *
 * Las decisiones de aquí salen de mirar cómo resuelven el problema las
 * tiendas grandes —Chewy en particular— pero ajustadas a un catálogo de 184
 * productos, no de cien mil. Copiar a Chewy sin ajustar la escala sería un
 * error: buena parte de sus decisiones existen porque su catálogo es
 * inabarcable, y este no lo es.
 *
 * ── POR QUÉ EL BUSCADOR OCUPA EL CENTRO Y ES GRANDE
 * Quien escribe en el buscador ya sabe qué quiere: es el tráfico con más
 * intención de compra del sitio y el que menos pasos necesita para llegar al
 * carrito. Chewy le da el espacio dominante del encabezado por eso, y aquí
 * aplica igual: escribir "arena" es más rápido que navegar dos niveles.
 *
 * ── POR QUÉ UN MEGA MENÚ Y NO UN DESPLEGABLE SIMPLE
 * Un menú de un nivel obliga a hacer clic para descubrir qué hay dentro. El
 * mega menú enseña la profundidad del catálogo sin navegar, y eso baja el
 * costo de exploración. Solo lo llevan las secciones que agrupan varias
 * categorías reales; poner una flecha en una sección sin hijos sería mentir
 * sobre lo que hay detrás.
 *
 * ── POR QUÉ NO HAY LIBRERÍA DE MENÚ
 * Esto son dos estados de React y CSS. Radix o Headless UI serían ~15 KB
 * comprimidos en la ruta crítica para resolver algo que el navegador ya sabe
 * hacer. El encabezado se pinta en todas las páginas: es el peor sitio para
 * agregar peso.
 *
 * ── POR QUÉ LA BARRA SUPERIOR DICE LO QUE DICE
 * El costo de envío es la primera objeción del comercio electrónico
 * costarricense. Enunciar "retiro en tienda sin costo" antes de que el
 * visitante vea un solo precio desactiva la fricción por adelantado. Misma
 * lógica del "Free shipping over $49" de Chewy, con una promesa que este
 * negocio sí puede cumplir.
 */

export default function NavBar({ navegacion, fraseManada = null, ofertas = null, campana = "ninguna" }: {
  navegacion: SeccionNav[]; fraseManada?: string | null; ofertas?: ResumenOfertas | null;
  /** Navidad AllPet 2026 (16/11/2026): manda sobre ofertas y La manada. */
  campana?: EstadoCampana;
}) {
  const { unidades, listo } = useCarrito();
  const [abierto, setAbierto] = useState(false);
  const [megaAbierto, setMegaAbierto] = useState<string | null>(null);
  const ruta = usePathname();
  const botonMenu = useRef<HTMLButtonElement>(null);
  const refEncabezado = useRef<HTMLElement>(null);
  // Celular (17/11/2026): al bajar, la fila del buscador se esconde y el
  // encabezado fijo queda en una sola línea (64 px en vez de ~124); al subir,
  // vuelve. Así la barra «Filtrar · Ordenar» del catálogo y el contenido
  // tienen lugar. No se esconde si el buscador tiene el foco o el menú está
  // abierto.
  //
  // 09/12/2026 — parpadeo en el celular al registrarse: esconder o mostrar
  // la fila cambia el alto de la página ~60 px; el navegador corrige el
  // desplazamiento, eso parecía otro movimiento y la fila volvía a cambiar
  // (ida y vuelta). Ahora: (1) mientras se escribe en CUALQUIER campo no se
  // toca (el teclado del celular mueve la página sola); (2) después de cada
  // cambio se ignoran 400 ms de movimiento; (3) hace falta moverse 30 px.
  const [buscadorOculto, setBuscadorOculto] = useState(false);
  useEffect(() => {
    let ultimo = window.scrollY;
    let quietoHasta = 0;
    let oculto = false;
    const alMover = () => {
      const y = window.scrollY;
      const ahora = performance.now();
      const el = document.activeElement;
      const escribiendo = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
      if (escribiendo || ahora < quietoHasta) { ultimo = y; return; }
      if (Math.abs(y - ultimo) < 30) return;
      const ocultar = y > ultimo && y > 180;
      ultimo = y;
      if (ocultar === oculto) return;
      oculto = ocultar;
      quietoHasta = ahora + 400;
      setBuscadorOculto(ocultar);
    };
    window.addEventListener("scroll", alMover, { passive: true });
    return () => window.removeEventListener("scroll", alMover);
  }, []);
  // Alto real del encabezado como variable CSS: lo usan las barras que se
  // pegan debajo de él (catálogo).
  useEffect(() => {
    const el = refEncabezado.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const medir = () => document.documentElement.style.setProperty("--alto-encabezado", `${el.offsetHeight}px`);
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    medir();
    return () => observador.disconnect();
  }, []);
  const cierreDiferido = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cerrar al navegar. Se ajusta durante el render comparando la ruta previa
  // en vez de en un efecto: así no hay un fotograma con el menú abierto
  // encima de la página nueva.
  const [rutaPrevia, setRutaPrevia] = useState(ruta);
  if (ruta !== rutaPrevia) {
    setRutaPrevia(ruta);
    if (abierto) setAbierto(false);
    if (megaAbierto) setMegaAbierto(null);
  }

  // Escape cierra lo que esté abierto y devuelve el foco (WCAG 2.1.2).
  useEffect(() => {
    if (!abierto && !megaAbierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (megaAbierto) {
        document.getElementById(`menu-boton-${megaAbierto}`)?.focus();
        setMegaAbierto(null);
      }
      if (abierto) {
        setAbierto(false);
        botonMenu.current?.focus();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [abierto, megaAbierto]);

  useEffect(() => {
    return () => {
      if (cierreDiferido.current) clearTimeout(cierreDiferido.current);
    };
  }, []);

  // Un retardo corto al salir evita que el panel se cierre cuando el cursor
  // cruza el hueco entre el botón y el panel. Sin esto el menú parpadea, que
  // es el defecto clásico de los mega menús mal hechos.
  const abrirMega = (id: string) => {
    if (cierreDiferido.current) clearTimeout(cierreDiferido.current);
    setMegaAbierto(id);
  };
  const cerrarMega = () => {
    if (cierreDiferido.current) clearTimeout(cierreDiferido.current);
    cierreDiferido.current = setTimeout(() => setMegaAbierto(null), 140);
  };

  // Rediseño 26/09/2026: el buscador sigue siempre a la vista —es el tráfico
  // con más intención de compra (ver arriba)— pero pierde el botón navy con
  // texto. El envío con Enter ya existía; el botón queda como ícono de 44px
  // para quien toca en vez de teclear. Sigue siendo un <form> GET sin JS.
  // 15/12/2026 (Oscar: «casi no se ve»): fondo blanco con borde navy de 2px,
  // lupa a la izquierda y botón navy «Buscar» a la derecha. Antes era gris claro sobre blanco y se perdía.
  const buscador = (id: string) => (
    <form
      action="/catalogo"
      role="search"
      className="flex items-center gap-2 rounded-full border-2 border-navy-500 bg-white py-1 pl-4 pr-1 shadow-[0_2px_10px_rgba(9,46,94,0.10)] transition-shadow focus-within:shadow-[0_0_0_4px_rgba(204,149,57,0.35)]"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-navy-500" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <label htmlFor={id} className="sr-only">
        Buscar productos
      </label>
      <input
        id={id}
        type="search"
        name="q"
        placeholder="Buscá productos o marcas"
        className="h-10 w-full min-w-0 rounded bg-transparent text-[15px] text-navy-500 placeholder:text-navy-400/90 focus-visible:outline-none"
      />
      <button
        type="submit"
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-navy-500 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorado-500 focus-visible:ring-offset-2 lg:px-5"
      >
        Buscar
      </button>
    </form>
  );

  const enlaceBarra =
    "rounded underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorado-400";
  const whatsapp = urlWhatsApp("Hola, les escribo desde allpetcr.com");
  const enlaceMovil =
    "block rounded-lg px-2 py-3 text-[15px] text-navy-500 transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500";

  return (
    <>
      {/* BARRA SUPERIOR — rediseño 26/09/2026. Una sola línea de 12px con
          tres datos verificables: la tienda existe, el retiro no cuesta y los
          entrega el mismo día en Heredia (antes decía «envíos en la GAM», 12/12). "Repetir pedido" y "Contacto" pasan acá en
          escritorio: son tareas de quien ya compró, no de quien explora, y
          en la fila principal le quitaban aire al menú. En móvil siguen
          dentro del menú desplegable. */}
      <div className={`${campana !== "ninguna" ? "bg-[#B3261E] text-white" : ofertas ? "bg-orange-700 text-white" : "bg-navy-500 text-crema-200"} text-[12px] font-light`}>
        <div className="mx-auto flex max-w-contenido items-center justify-center gap-6 px-6 py-1.5 lg:justify-between">
          {/* Con una promoción vigente, la línea la anuncia (04/11/2026) con
              su vigencia, que es lo que pide el MEIC. Si no, la invitación a
              la manada (14/10/2026); a quien ya se unió, la de siempre. */}
          <p>
            {campana !== "ninguna" ? (
              <AvisoCampanaBarra estado={campana} />
            ) : ofertas ? (
              <Link href={HREF_OFERTAS}
                className="inline-flex items-center gap-1.5 font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <span aria-hidden="true">🔥</span>
                <span><strong className="font-extrabold uppercase tracking-wide">{ofertas.nombre}</strong>
                  {" "}· hasta {ofertas.pctMax} % OFF<span className="hidden sm:inline"> · hasta el {fechaCorta(ofertas.hasta)}</span></span>
                <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <AvisoBarra frase={fraseManada} normal={<>
                Pedido antes de las 4 p.m., te llega hoy en Heredia
              </>} />
            )}
          </p>
          <ul className="hidden items-center gap-5 lg:flex">
            {whatsapp && (
              <li>
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={enlaceBarra}>
                  Escribinos al {negocio.telefonoVisible}
                </a>
              </li>
            )}
            <li>
              <Link href="/recompra" className={enlaceBarra}>
                Volver a pedir
              </Link>
            </li>
            <li>
              <Link href="/contacto" className={enlaceBarra}>
                Contacto
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <header ref={refEncabezado} className="sticky top-0 z-50 border-b border-crema-300 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-contenido px-4 sm:px-6">
          {/* Una sola fila en escritorio: logo · menú · buscador · carrito.
              La segunda fila que había antes llevaba el encabezado a ~130px;
              con tres secciones de menú caben todas en la misma línea. */}
          <div className="flex h-16 items-center gap-3 sm:gap-6 lg:h-[72px]">
            <button
              ref={botonMenu}
              type="button"
              onClick={() => setAbierto((v) => !v)}
              aria-expanded={abierto}
              aria-controls="menu-movil"
              aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
              className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-navy-500 transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 lg:hidden"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                {abierto ? (
                  <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>
                ) : (
                  <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>
                )}
              </svg>
            </button>

            {/* El logo real, en línea en el HTML: cero peticiones de red y
                cero salto de diseño en la ruta crítica. */}
            <Link
              href="/"
              aria-label="AllPetcr.com — ir al inicio"
              className="shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
            >
              <Marca variante="horizontal" decorativo className="h-6 w-auto sm:h-7" />
            </Link>

            {/* Menú de escritorio con mega menú. Mismos datos y misma lógica
                que antes (lib/navegacion.ts); solo cambió dónde se pinta. */}
            <nav aria-label="Categorías" className="hidden lg:block" onClick={(e) => {
              if ((e.target as Element).closest("a")) setMegaAbierto(null);
            }}>
              <ul className="flex items-center">
                {navegacion.map((seccion) => {
                  const tieneHijos = seccion.grupos.length > 0;
                  const desplegado = megaAbierto === seccion.id;
                  // Perros y Gatos (12/12/2026): columnas con cada categoría y
                  // sus subcategorías. Alimentos sigue siendo una lista simple.
                  const enColumnas = seccion.grupos.some((g) => g.hijos?.length);
                  return (
                    <li
                      key={seccion.id}
                      className="relative flex items-center"
                      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setMegaAbierto(null); }}
                      onMouseEnter={() => tieneHijos && abrirMega(seccion.id)}
                      onMouseLeave={cerrarMega}
                    >
                      <Link
                        href={seccion.href}
                        className={`rounded-lg py-2.5 pl-3 text-[14.5px] font-medium transition-colors hover:text-dorado-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 ${tieneHijos ? "pr-0.5" : "pr-3"} ${seccion.id === "ofertas" ? "font-bold text-orange-700" : "text-navy-500"}`}
                      >
                        {seccion.id === "ofertas" && <span aria-hidden="true">🔥 </span>}
                        {seccion.label}
                      </Link>
                      {tieneHijos && (
                        <button
                          type="button"
                          id={`menu-boton-${seccion.id}`}
                          aria-label={`Categorías de ${seccion.label}`}
                          aria-expanded={desplegado}
                          aria-controls={`submenu-${seccion.id}`}
                          onClick={() => setMegaAbierto(desplegado ? null : seccion.id)}
                          className="grid min-h-11 min-w-9 place-items-center rounded-lg text-navy-400 transition-colors hover:text-navy-500 focus-visible:ring-2 focus-visible:ring-navy-500"
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"
                            className={`transition-transform duration-200 motion-reduce:transition-none ${desplegado ? "rotate-180" : ""}`}>
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
                      )}

                      {tieneHijos && desplegado && (
                        <div
                          id={`submenu-${seccion.id}`}
                          onMouseEnter={() => abrirMega(seccion.id)}
                          onMouseLeave={cerrarMega}
                          className={`absolute left-0 top-full z-50 rounded-card border border-crema-300 bg-white p-3 shadow-[0_16px_48px_rgba(9,46,94,0.12)] ${enColumnas ? "max-h-[calc(100vh-7.5rem)] w-[min(1180px,calc(100vw-6rem))] overflow-y-auto p-5" : "w-max min-w-[270px]"}`}
                        >
                          {enColumnas ? (
                            <ul className="grid grid-cols-4 gap-x-6 gap-y-5 xl:grid-cols-5">
                              {seccion.grupos.map((g) => (
                                <li key={g.href + g.label}>
                                  <Link
                                    href={g.href}
                                    className="block rounded px-2 py-1 text-[13.5px] font-semibold text-navy-500 transition-colors hover:text-dorado-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                                  >
                                    {g.label}
                                  </Link>
                                  {g.hijos && g.hijos.length > 0 && (
                                    <ul className="mt-0.5">
                                      {g.hijos.map((h) => (
                                        <li key={h.href}>
                                          <Link
                                            href={h.href}
                                            className="block rounded px-2 py-1 text-[13px] text-navy-400 transition-colors hover:bg-crema-200 hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                                          >
                                            {h.label}
                                          </Link>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                          <ul className="space-y-0.5">
                            {seccion.grupos.map((g) => (
                              <li key={g.href + g.label}>
                                <Link
                                  href={g.href}
                                  className="block rounded-lg px-3 py-2 text-sm text-navy-400 transition-colors hover:bg-crema-200 hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                                >
                                  {g.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                          )}
                          <Link
                            href={seccion.href}
                            className="mt-2 block border-t border-crema-300 px-3 pt-3 text-xs font-medium text-dorado-700 transition-colors hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                          >
                            Ver todo en {seccion.label} →
                          </Link>
                        </div>
                      )}
                    </li>
                  );
                })}
                <li>
                  <Link
                    href="/catalogo"
                    className="rounded-lg px-3 py-2.5 text-[14.5px] font-medium text-navy-500 transition-colors hover:text-dorado-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                  >
                    Todo
                  </Link>
                </li>
              </ul>
            </nav>

            <div className="ml-auto hidden w-full max-w-sm sm:block lg:max-w-[480px] xl:max-w-[580px]">{buscador("buscar-esc")}</div>

            <Link
              href="/carrito"
              className="relative ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-navy-500 transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 sm:ml-0"
              aria-label={
                listo && unidades > 0
                  ? `Carrito, ${unidades} ${unidades === 1 ? "artículo" : "artículos"}`
                  : "Carrito, vacío"
              }
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              {/* Solo tras hidratar: si el servidor pinta un número y el
                  cliente lo cambia, hay desajuste de hidratación. */}
              {listo && unidades > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-dorado-500 px-1 text-[10.5px] font-semibold text-navy-700">
                  {unidades > 99 ? "99+" : unidades}
                </span>
              )}
            </Link>
          </div>

          {/* Buscador móvil: ancho completo, fuera de la fila apretada. */}
          <div
            className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none sm:hidden ${
              buscadorOculto && !abierto ? "grid-rows-[0fr]" : "grid-rows-[1fr]"
            }`}
            inert={buscadorOculto && !abierto}
          >
            <div className="overflow-hidden">
              <div className="pb-3">{buscador("buscar-mov")}</div>
            </div>
          </div>
        </div>

        {/* Menú móvil: lista con las subcategorías indentadas. Un acordeón
            anidado agregaría estado y un toque extra sin beneficio real con
            este número de categorías. */}
        {abierto && (
          <nav
            id="menu-movil"
            onClick={(e) => { if ((e.target as Element).closest("a")) setAbierto(false); }}
            aria-label="Categorías"
            className="max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain border-t border-crema-300 bg-white lg:hidden"
          >
            <ul className="mx-auto max-w-contenido px-4 py-3 sm:px-6">
              {navegacion.map((seccion) => (
                <li key={seccion.id} className="border-b border-crema-300 py-1 last:border-0">
                  {/* Icono solo en móvil: en una lista vertical ayuda a
                      escanear sin leer. En escritorio se omite a propósito. */}
                  <Link
                    href={seccion.href}
                    className="flex items-center gap-3 rounded-lg px-2 py-3 text-[17px] font-medium text-navy-500 transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-crema-200 text-navy-400"
                      aria-hidden="true"
                    >
                      <IconoCategoria nombre={seccion.id} className="h-4 w-4" />
                    </span>
                    {seccion.label}
                  </Link>
                  {seccion.grupos.length > 0 && (
                    <details>
                    <summary className="cursor-pointer rounded-lg px-5 py-3 text-sm text-navy-500">Ver categorías de {seccion.label.toLowerCase()}</summary>
                    <ul className="pb-1.5">
                      {seccion.grupos.map((g) => (
                        <li key={g.href + g.label}>
                          <Link
                            href={g.href}
                            className={`block rounded-lg py-2.5 pl-5 pr-2 text-sm transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 ${g.hijos?.length ? "font-medium text-navy-500" : "font-light text-navy-400"}`}
                          >
                            {g.label}
                          </Link>
                          {g.hijos && g.hijos.length > 0 && (
                            <ul>
                              {g.hijos.map((h) => (
                                <li key={h.href}>
                                  <Link
                                    href={h.href}
                                    className="block rounded-lg py-2 pl-9 pr-2 text-sm font-light text-navy-400 transition-colors hover:bg-crema-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                                  >
                                    {h.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                    </details>
                  )}
                </li>
              ))}
              <li className="pt-1">
                <Link href="/catalogo" className={enlaceMovil}>
                  Todo el catálogo
                </Link>
                {campana === "abierta" ? (
                  <Link href="/navidad?o=web-menu#registro" className={enlaceMovil}>
                    🎄 Sorteo de Navidad · Registrate gratis
                  </Link>
                ) : (
                  <Link href="/manada?o=web-menu" className={enlaceMovil}>
                    🐾 La manada{fraseManada ? ` · ${fraseManada}` : ""}
                  </Link>
                )}
              </li>
              <li>
                <Link href="/recompra" className={enlaceMovil}>
                  Volver a pedir
                </Link>
                <Link href="/contacto" className={enlaceMovil}>
                  Contacto
                </Link>
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={enlaceMovil}>
                    Escribinos al {negocio.telefonoVisible}
                  </a>
                )}
              </li>
            </ul>
          </nav>
        )}
      </header>
    </>
  );
}
