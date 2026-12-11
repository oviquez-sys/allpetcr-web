"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCarrito, resolverCarrito, sePuedePedir } from "@/lib/carrito";
import DireccionEntregaCliente, { type DireccionEntrega } from "@/components/DireccionEntregaCliente";
import { formatoColones } from "@/lib/formato";
import { negocio, urlWhatsApp, faltante } from "@/lib/negocio";
import { guardarUltimoPedido, programarRecordatorio } from "@/lib/recompra";
import type { Producto } from "@/lib/types";
import type { ResultadoCheckout } from "@/lib/checkoutServidor";
import { crearTextoPedido } from "@/lib/pedidoWhatsApp";
import { guardarBorrador, leerBorrador } from "@/lib/borradorCheckout";
import { leerOrigen } from "@/lib/origenCampana";
import CajaSorteo from "@/components/campana/CajaSorteo";
import { useBeneficiosCampana } from "@/components/campana/useBeneficiosCampana";
import { resumirBeneficios, zonasLegibles, type BeneficiosErp } from "@/lib/campana";
import { clavePedido } from "@/lib/clavePedido";
import { LEYENDA_PREFERENCIA } from "@/lib/preferencias";

type Entrega = "retiro" | "coordinar";

interface Errores {
  nombre?: string;
  telefono?: string;
  direccion?: string;
  terminos?: string;
}

const DIRECCION_VACIA: DireccionEntrega = {
  lat: null, lng: null, provincia: "", canton: "", distrito: "", senas: "",
};

/**
 * Confirmación de pedido.
 *
 * Por qué WhatsApp y no una pasarela de pago: cobrar en línea exige cuenta de
 * comercio, definición fiscal (el régimen simplificado no emite factura
 * electrónica) y manejo de datos de tarjeta. Nada de eso está resuelto, y
 * simularlo sería peor que no ofrecerlo. WhatsApp es además el canal donde el
 * cliente costarricense ya está, y deja al comercio confirmar existencias
 * antes de comprometerse.
 *
 * El pedido se arma como texto legible: quien lo reciba en la tienda tiene que
 * poder leerlo sin descifrar códigos.
 */
export default function CheckoutCliente({
  productos,
  porcentajeManada = null,
  manadaSinAlimentos = false,
  campana = null,
}: {
  productos: Producto[];
  /** Porcentaje de la regalía de La manada vigente en el ERP, o null. */
  porcentajeManada?: string | null;
  /** La regalía no rebaja el alimento (05/11/2026). */
  manadaSinAlimentos?: boolean;
  /** Navidad AllPet 2026 (16/11/2026): null si no hay campaña abierta. */
  campana?: { zonas: string[] } | null;
}) {
  const { lineas, listo } = useCarrito();
  const [catalogo, setCatalogo] = useState(productos);
  const { items, hayProblemas } = useMemo(
    () => resolverCarrito(lineas, catalogo),
    [lineas, catalogo],
  );

  const comprables = items.filter((i) => sePuedePedir(i.producto));
  const totalComprable = comprables.reduce((s, i) => s + i.subtotal, 0);
  const cambiosPrecio = items.filter((i) => i.precioCambio && i.producto);
  const problemasBloqueantes = items.filter(
    (i) => i.descatalogado || (i.producto && !sePuedePedir(i.producto)),
  );

  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [entrega, setEntrega] = useState<Entrega>("retiro");
  const [direccion, setDireccion] = useState<DireccionEntrega>(DIRECCION_VACIA);
  const [nota, setNota] = useState("");
  const [codigoManada, setCodigoManada] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [enviado, setEnviado] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [errorPedido, setErrorPedido] = useState("");
  const [mensajePreparado, setMensajePreparado] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [aceptaCambios, setAceptaCambios] = useState(false);
  // Aceptación expresa de términos y privacidad (Reglamento 37899-MEIC
  // art. 190 y Ley 8968 art. 5). Nunca viene marcada de antemano (art. 188).
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [recordatorioDias, setRecordatorioDias] = useState<number | null>(null);
  // Sorteo de Navidad: inscribirse desde el pedido (la casilla incluye
  // aceptar las bases, como en /navidad) y lo que el ERP anotó del pedido.
  const [inscribirSorteo, setInscribirSorteo] = useState(false);
  const [anotado, setAnotado] = useState<{ numero: string | null; beneficios: BeneficiosErp | null; inscrito: string | null } | null>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refTelefono = useRef<HTMLInputElement>(null);
  const refPreparado = useRef<HTMLHeadingElement>(null);
  const refAceptaCambios = useRef<HTMLInputElement>(null);
  const refAceptaTerminos = useRef<HTMLInputElement>(null);
  // Borrador del formulario (lib/borradorCheckout.ts): se recupera al montar
  // y se guarda en cada cambio, para que Atrás/Adelante no borre lo escrito.
  const [borradorLeido, setBorradorLeido] = useState(false);
  useEffect(() => {
    const b = leerBorrador();
    if (b) {
      /* eslint-disable react-hooks/set-state-in-effect -- restauración única desde sessionStorage al montar */
      setNombre(b.nombre);
      setTelefono(b.telefono);
      setEntrega(b.entrega);
      setDireccion(b.direccion);
      setNota(b.nota);
      setCodigoManada(b.codigoManada);
    }
    setBorradorLeido(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (borradorLeido) guardarBorrador({ nombre, telefono, entrega, direccion, nota, codigoManada });
  }, [borradorLeido, nombre, telefono, entrega, direccion, nota, codigoManada]);
  const pedidoActual = useRef("");
  useEffect(() => { pedidoActual.current = JSON.stringify(lineas); }, [lineas]);
  useEffect(() => { if (enviado) refPreparado.current?.focus(); }, [enviado]);

  const sinWhatsApp = faltante(negocio.whatsapp);

  // Lo que la campaña le da a ESTE pedido, calculado por el ERP. Se vuelve a
  // preguntar cuando cambian las líneas, la entrega, la dirección o el
  // teléfono (con el teléfono el ERP sabe si la persona ya participa).
  const telefonoOcho = telefono.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, "");
  const { resumen: resumenSorteo, cargando: cargandoSorteo } = useBeneficiosCampana({
    lineas: comprables.map((i) => ({ sku: i.sku, cantidad: i.cantidad })),
    entrega: entrega === "coordinar" ? "ENV" : "RET",
    canton: entrega === "coordinar" ? direccion.canton : "",
    distrito: entrega === "coordinar" ? direccion.distrito : "",
    telefono: telefonoOcho.length === 8 ? telefonoOcho : "",
  }, Boolean(campana) && listo && !enviado);

  // Devuelve los errores directamente en vez de solo actualizar el estado:
  // `enviar` necesita saber YA, en el mismo tick, cuál campo falló para
  // moverle el foco. Leer el DOM (`querySelector('[aria-invalid=true]')`)
  // justo después de `setErrores` no servía — React aplica el estado antes
  // de repintar, no antes de que termine esta función, así que el atributo
  // todavía no existía en el DOM cuando se lo buscaba.
  function validar(): Errores {
    const e: Errores = {};
    if (nombre.trim().length < 3) e.nombre = "Escribí tu nombre completo.";
    // Costa Rica: 8 dígitos. Se aceptan espacios y guiones al escribir.
    const soloDigitos = telefono.replace(/\D/g, "");
    if (!/^(506)?[2-8]\d{7}$/.test(soloDigitos)) e.telefono = "Escribí un teléfono de Costa Rica de 8 dígitos, con +506 opcional.";
    // Solo se exige dirección cuando hay que llevar el pedido a algún lado
    // (ítem 33): retiro en tienda no necesita ni mapa ni señas.
    if (entrega === "coordinar") {
      if (!direccion.provincia.trim() || !direccion.canton.trim() || !direccion.distrito.trim() || !direccion.senas.trim()) {
        e.direccion = "Completá provincia, cantón, distrito y señas. El mapa es opcional.";
      }
    }
    if (!aceptaTerminos) e.terminos = "Para continuar, aceptá los términos y la política de privacidad.";
    return e;
  }

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    if (verificando) return;
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) {
      // Llevar el foco al primer campo con error (WCAG 3.3.1), por ref y no
      // por consulta al DOM: la ref apunta al input real sin depender de que
      // React ya haya repintado aria-invalid.
      if (e.nombre) refNombre.current?.focus();
      else if (e.telefono) refTelefono.current?.focus();
      else if (e.direccion) document.getElementById("direccion-provincia")?.focus();
      else if (e.terminos) refAceptaTerminos.current?.focus();
      return;
    }
    if (problemasBloqueantes.length > 0) {
      setErrorPedido("Quitá o reemplazá los productos no disponibles antes de preparar el pedido.");
      return;
    }
    if (cambiosPrecio.length > 0 && !aceptaCambios) {
      setErrorPedido("Confirmá que revisaste los precios vigentes.");
      refAceptaCambios.current?.focus();
      return;
    }
    setVerificando(true);
    setErrorPedido("");
    const pedidoVerificado = JSON.stringify(lineas);
    try {
      const respuesta = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lineas: lineas.map(({ sku, cantidad }) => ({ sku, cantidad })) }),
        signal: AbortSignal.timeout(30000),
      });
      if (!respuesta.ok) throw new Error("No pudimos verificar el pedido. Tu carrito se conserva; intentá de nuevo.");
      const resultado: ResultadoCheckout = await respuesta.json();
      if (pedidoActual.current !== pedidoVerificado) {
        setErrorPedido("El carrito cambió durante la verificación. Revisalo y prepará nuevamente el pedido.");
        return;
      }
      if (resultado.problemas.length) {
        setErrorPedido(`${resultado.problemas.join(" ")} Volvé al carrito para revisar los productos.`);
        return;
      }
      const cambio = resultado.items.some((i) => catalogo.find((p) => p.sku === i.sku)?.precio_venta !== i.precioUnitario);
      if (cambio) {
        setAceptaCambios(false);
        setCatalogo((actual) => actual.map((p) => {
          const vigente = resultado.items.find((i) => i.sku === p.sku);
          return vigente ? { ...p, precio_venta: vigente.precioUnitario, nombre: vigente.nombre } : p;
        }));
        const diferencias = resultado.items.filter((i) => catalogo.find((p) => p.sku === i.sku)?.precio_venta !== i.precioUnitario)
          .map((i) => `${i.nombre} (${i.sku}): ${formatoColones(catalogo.find((p) => p.sku === i.sku)?.precio_venta ?? 0)} → ${formatoColones(i.precioUnitario)}`).join(". ");
        setErrorPedido(`Los precios cambiaron. ${diferencias}. Revisá el resumen antes de preparar nuevamente el pedido.`);
        return;
      }
      // Anotar el pedido en el ERP (WEB-n): así la caja lo encuentra y, al
      // cobrarlo, le acredita los números a esta persona. Si el ERP no
      // responde, el pedido sale igual por WhatsApp, sin número.
      let anotacion: { numero: string | null; beneficios: BeneficiosErp | null; inscrito: string | null } =
        { numero: null, beneficios: null, inscrito: null };
      try {
        const lineasPedido = lineas.map(({ sku, cantidad }) => ({ sku, cantidad }));
        // Color o talla preferida (11/12/2026): el ERP recibe las líneas por
        // código, así que la preferencia va en la nota del pedido.
        const notaPreferencias = lineas.filter((l) => l.preferencia)
          .map((l) => `${catalogo.find((p) => p.sku === l.sku)?.nombre ?? l.sku} (${l.sku}): ${l.preferencia}`)
          .join(" · ");
        const notaConPreferencias = [notaPreferencias && `Preferencias: ${notaPreferencias}`, nota.trim()]
          .filter(Boolean).join(" | ");
        const datosPedido = {
          nombre, telefono, entrega: entrega === "coordinar" ? "ENV" : "RET", lineas: lineasPedido,
          provincia: entrega === "coordinar" ? direccion.provincia : "",
          canton: entrega === "coordinar" ? direccion.canton : "",
          distrito: entrega === "coordinar" ? direccion.distrito : "",
          senas: entrega === "coordinar" ? direccion.senas : "",
          nota: notaConPreferencias, origen: leerOrigen(),
        };
        const r = await fetch("/api/pedidos/por-confirmar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...datosPedido, clave: clavePedido(datosPedido),
            inscribir: Boolean(campana) && inscribirSorteo, acepta_bases: inscribirSorteo, fuente: "checkout",
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (r.ok) {
          const d = await r.json();
          anotacion = { numero: d.numero ?? null, beneficios: d.beneficios ?? null, inscrito: d.inscrito ?? null };
        }
      } catch {
        // Sin número: el pedido igual se manda por WhatsApp.
      }
      if (pedidoActual.current !== pedidoVerificado) {
        setErrorPedido("El carrito cambió durante la confirmación. Revisá el resumen actualizado y prepará nuevamente el pedido.");
        return;
      }
      setAnotado(anotacion);
      setMensajePreparado(crearTextoPedido(resultado, {
        nombre, telefono, entrega, direccion, nota, codigoManada, origen: leerOrigen(),
        preferencias: Object.fromEntries(lineas.filter((l) => l.preferencia).map((l) => [l.sku, l.preferencia!])),
        numeroPedido: anotacion.numero ?? undefined,
        sorteo: resumirBeneficios(anotacion.beneficios,
          anotacion.inscrito === "si" || anotacion.inscrito === "ya"),
        inscritoAhora: anotacion.inscrito === "si",
      }));
    // Guardamos solo una copia local del pedido preparado. Al volver a pedir,
    // se resuelve otra vez contra el catálogo actual: este historial nunca
    // impone precios ni disponibilidad viejos.
    guardarUltimoPedido(
      resultado.items.map((i) => ({
        sku: i.sku,
        cantidad: i.cantidad,
        nombreGuardado: i.nombre,
        precioGuardado: i.precioUnitario,
      })),
    );
    setEnviado(true);
    } catch {
      setErrorPedido("No pudimos verificar el pedido. Tu carrito se conserva; intentá de nuevo.");
    } finally {
      setVerificando(false);
    }
  }

  if (!listo) {
    return (
      <div className="mx-auto max-w-contenido px-6 py-20">
        <div className="h-8 w-52 animate-pulse rounded bg-crema-300" />
      </div>
    );
  }

  if (enviado) {
    return (
      <div className="mx-auto max-w-contenido px-6 py-24">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-dorado-100">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
              className="text-dorado-600" aria-hidden="true">
              <path d="m20 6-11 11-5-5" />
            </svg>
          </div>
          <h1 ref={refPreparado} tabIndex={-1} className="mt-7 font-display text-headline text-navy-500">
            Pedido preparado
          </h1>
          {anotado?.numero && (
            <p className="mt-2 text-[15px] font-semibold text-navy-500">Pedido {anotado.numero}</p>
          )}
          <p className="mt-3 text-[15px] font-light leading-relaxed text-navy-400">
            Revisá el texto y abrí WhatsApp para enviarlo. Prepararlo no confirma ni reserva productos. Tu carrito se conserva.
          </p>
          {anotado?.beneficios && (
            <div className="text-left">
              <CajaSorteo resumen={resumirBeneficios(anotado.beneficios, anotado.inscrito === "si" || anotado.inscrito === "ya")}
                cargando={false} mostrarEnvio={entrega === "coordinar"} />
            </div>
          )}
          {anotado?.inscrito === "si" && (
            <p className="mt-3 text-[15px] font-semibold text-emerald-800">¡Ya estás participando en el sorteo!</p>
          )}
          <textarea aria-label="Texto del pedido preparado" readOnly value={mensajePreparado} rows={10} className="mt-5 w-full rounded-lg border border-crema-400 p-3 text-left text-sm text-navy-500" />
          <a href={urlWhatsApp(mensajePreparado)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-full bg-navy-500 px-6 py-3 text-white">Abrir WhatsApp para enviar</a>
          <button type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(mensajePreparado); setCopiado(true); }
            catch { setErrorPedido("Seleccioná y copiá el texto del pedido manualmente."); }
          }} className="m-2 rounded-full border border-navy-500 px-5 py-3 text-navy-500">Copiar pedido</button>
          <p role="status" className="text-sm text-navy-500">{copiado ? "Pedido copiado." : errorPedido}</p>
          <button type="button" onClick={() => { setEnviado(false); setCopiado(false); }} className="mt-3 rounded px-4 py-3 text-navy-500 underline">Volver a revisar</button>
          <p className="mt-2 text-sm font-light text-navy-400">
            Te confirmamos existencias y el total antes de preparar todo.
          </p>
          <section className="mt-8 rounded-card border border-crema-400 bg-white p-5 text-left">
            <h2 className="text-sm font-medium text-navy-500">¿Cuándo querés volver a pedir?</h2>
            <p className="mt-1.5 text-xs font-light leading-relaxed text-navy-400">
              Te lo mostraremos al volver a este navegador. El recordatorio queda solo en
              este navegador: no enviamos notificaciones.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[15, 30, 45].map((dias) => (
                <button
                  key={dias}
                  type="button"
                  onClick={() => {
                    programarRecordatorio(dias);
                    setRecordatorioDias(dias);
                  }}
                  className={`rounded-full border px-4 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 ${
                    recordatorioDias === dias
                      ? "border-navy-500 bg-navy-500 text-crema-100"
                      : "border-crema-400 text-navy-400 hover:border-navy-300 hover:text-navy-500"
                  }`}
                >
                  {recordatorioDias === dias ? `Recordatorio en ${dias} días ✓` : `${dias} días`}
                </button>
              ))}
            </div>
          </section>
          <Link
            href="/recompra"
            className="mt-5 inline-block rounded-full border border-crema-400 px-6 py-3 text-sm text-navy-400 transition-colors hover:border-navy-300 hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
          >
            Ver pedido preparado
          </Link>
          <Link
            href="/catalogo"
            className="mt-5 inline-block rounded-full bg-navy-500 px-8 py-3.5 text-sm font-medium text-crema-100 transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
          >
            Seguir viendo productos
          </Link>
        </div>
      </div>
    );
  }

  if (comprables.length === 0) {
    return (
      <div className="mx-auto max-w-contenido px-6 py-24 text-center">
        <h1 className="font-display text-headline text-navy-500">
          No hay nada que pedir
        </h1>
        <p className="mt-3 text-[15px] font-light text-navy-400">
          Tu carrito está vacío o los productos ya no están disponibles.
        </p>
        <Link
          href="/catalogo"
          className="mt-8 inline-block rounded-full bg-navy-500 px-8 py-3.5 text-sm font-medium text-crema-100 transition-colors hover:bg-navy-600"
        >
          Ver catálogo
        </Link>
      </div>
    );
  }

  const claseCampo =
    "mt-2 w-full rounded-lg border border-crema-400 bg-white px-4 py-3 text-[15px] text-navy-500 outline-none transition-colors focus:border-navy-400 focus-visible:ring-2 focus-visible:ring-navy-500";

  return (
    <div className="mx-auto max-w-contenido px-6 py-12">
      <nav aria-label="Ruta" className="text-xs text-navy-400">
        <Link href="/carrito" className="rounded hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500">
          Carrito
        </Link>
        <span className="px-2">/</span>
        <span className="text-navy-400">Confirmar pedido</span>
      </nav>

      <h1 className="mt-4 font-display text-headline text-navy-500">
        Confirmar pedido
      </h1>

      {sinWhatsApp && (
        <div role="alert" className="mt-6 rounded-card border border-dorado-400 bg-dorado-50 px-5 py-4 text-sm text-dorado-900">
          <strong className="font-semibold">Falta configurar el WhatsApp del negocio.</strong>{" "}
          Completá <code className="font-mono text-[12.5px]">whatsapp</code> en{" "}
          <code className="font-mono text-[12.5px]">lib/negocio.ts</code> para que el
          pedido se pueda enviar.
        </div>
      )}

      {hayProblemas && (
        <section aria-labelledby="cambios-carrito" className="mt-6 rounded-card border border-dorado-300 bg-dorado-50 px-5 py-4 text-sm text-dorado-900">
          <h2 id="cambios-carrito" className="font-semibold">Revisá los cambios del carrito</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {items.filter((i) => i.descatalogado).map((i) => (
              <li key={i.sku}>Código {i.sku}: ya no está en el catálogo.</li>
            ))}
            {items.filter((i) => i.producto && !i.producto.disponible).map((i) => (
              <li key={i.sku}>{i.producto!.nombre} ({i.sku}): sin existencias.</li>
            ))}
            {items.filter((i) => i.producto?.disponible && i.producto.solo_consulta).map((i) => (
              <li key={i.sku}>
                {i.producto!.nombre} ({i.sku}): se pide solo después de consultarnos por WhatsApp
                {i.producto!.solo_consulta === "talla" ? " qué talla hay disponible" : " cómo usarlo"}.
              </li>
            ))}
            {cambiosPrecio.map((i) => (
              <li key={i.sku}>
                {i.producto!.nombre} ({i.sku}): {formatoColones(i.precioAnterior)} → {formatoColones(i.producto!.precio_venta)}.
              </li>
            ))}
          </ul>
          {cambiosPrecio.length > 0 && problemasBloqueantes.length === 0 && (
            <label className="mt-4 flex min-h-11 items-center gap-3 text-navy-500">
              <input
                ref={refAceptaCambios}
                type="checkbox"
                checked={aceptaCambios}
                onChange={(e) => {
                  setAceptaCambios(e.target.checked);
                  if (e.target.checked) setErrorPedido("");
                }}
                className="h-5 w-5 accent-navy-500"
              />
              Revisé y acepto los precios vigentes mostrados.
            </label>
          )}
          {problemasBloqueantes.length > 0 && (
            <Link href="/carrito" className="mt-4 inline-block rounded underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-navy-500">
              Volver al carrito para corregirlo
            </Link>
          )}
        </section>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
        <form onSubmit={enviar} noValidate aria-busy={verificando}>
          <fieldset disabled={verificando}>
          <fieldset>
            <legend className="text-sm font-medium uppercase tracking-wider text-navy-400">
              Tus datos
            </legend>

            <div className="mt-5">
              <label htmlFor="nombre" className="block text-sm text-navy-500">
                Nombre completo <span className="text-dorado-700" aria-hidden="true">*</span>
              </label>
              <input
                id="nombre"
                ref={refNombre}
                type="text"
                autoComplete="name"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                aria-required="true"
                aria-invalid={errores.nombre ? "true" : undefined}
                aria-describedby={errores.nombre ? "err-nombre" : undefined}
                className={`${claseCampo} ${errores.nombre ? "border-red-600" : "border-crema-400"}`}
              />
              {errores.nombre && (
                <p id="err-nombre" role="alert" className="mt-1.5 text-[13px] text-red-700">
                  {errores.nombre}
                </p>
              )}
            </div>

            <div className="mt-5">
              <label htmlFor="telefono" className="block text-sm text-navy-500">
                Teléfono <span className="text-dorado-700" aria-hidden="true">*</span>
              </label>
              <input
                id="telefono"
                ref={refTelefono}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="8888-7777"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                aria-required="true"
                aria-invalid={errores.telefono ? "true" : undefined}
                aria-describedby={errores.telefono ? "err-telefono" : "ayuda-telefono"}
                className={`${claseCampo} ${errores.telefono ? "border-red-600" : "border-crema-400"}`}
              />
              {errores.telefono ? (
                <p id="err-telefono" role="alert" className="mt-1.5 text-[13px] text-red-700">
                  {errores.telefono}
                </p>
              ) : (
                <p id="ayuda-telefono" className="mt-1.5 text-[12.5px] text-navy-400">
                  Para confirmarte el pedido.
                </p>
              )}
            </div>
          </fieldset>

          <fieldset className="mt-9">
            <legend className="text-sm font-medium uppercase tracking-wider text-navy-400">
              Entrega
            </legend>
            <div className="mt-4 space-y-3">
              {([
                ["retiro", "Retiro en tienda", "Sin costo. Te avisamos cuando esté listo."],
                ["coordinar", "Coordinar envío", campana
                  ? `Completá la dirección. En pedidos de más de ₡20.000 a ${zonasLegibles(campana.zonas) || "nuestra zona de Heredia"}, el envío es gratis; si no, costo y plazo se confirman por WhatsApp.`
                  : "Completá la dirección. Costo y plazo se confirman por WhatsApp."],
              ] as const).map(([valor, titulo, detalle]) => (
                <label
                  key={valor}
                  className={`flex cursor-pointer gap-3 rounded-card border p-4 transition-colors ${
                    entrega === valor ? "border-navy-400 bg-white" : "border-crema-400 hover:border-navy-200"
                  }`}
                >
                  <input
                    type="radio"
                    name="entrega"
                    value={valor}
                    checked={entrega === valor}
                    onChange={() => setEntrega(valor)}
                    className="mt-1 h-4 w-4 shrink-0 accent-navy-500"
                  />
                  <span>
                    <span className="block text-[15px] text-navy-500">{titulo}</span>
                    <span className="mt-0.5 block text-[13px] font-light text-navy-400">
                      {detalle}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {entrega === "coordinar" && (
              <div className="mt-5">
                <DireccionEntregaCliente valor={direccion} onCambiar={setDireccion} error={errores.direccion} />
                {errores.direccion && (
                  <p id="err-direccion" role="alert" className="mt-2 text-[13px] text-red-700">
                    {errores.direccion}
                  </p>
                )}
              </div>
            )}
          </fieldset>

          <div className="mt-9">
            <label htmlFor="codigo-manada" className="block text-sm text-navy-500">
              ¿Tenés un código de La manada? <span className="text-navy-400">(opcional)</span>
            </label>
            <input
              id="codigo-manada"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={40}
              value={codigoManada}
              onChange={(e) => setCodigoManada(e.target.value)}
              aria-describedby="ayuda-codigo-manada"
              className={`${claseCampo} border-crema-400`}
            />
            <p id="ayuda-codigo-manada" className="mt-1.5 text-[12.5px] leading-relaxed text-navy-400">
              Escribí tu código o el WhatsApp con que te registraste.
              {porcentajeManada ? ` El ${porcentajeManada} % aplica a tu primera compra${manadaSinAlimentos ? ", excepto alimentos" : ""}.` : ""}{" "}
              Lo validamos y te confirmamos el total con el descuento por WhatsApp antes de que pagués.
            </p>
          </div>

          <div className="mt-9">
            <label htmlFor="nota" className="block text-sm text-navy-500">
              Nota para el pedido <span className="text-navy-400">(opcional)</span>
            </label>
            <textarea
              id="nota"
              rows={3}
              maxLength={300}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Alguna preferencia, marca alternativa, horario para retirar…"
              className={`${claseCampo} resize-none border-crema-400`}
            />
          </div>

          {campana && !resumenSorteo?.participa && (
            <div className="mt-8 rounded-card border border-[#B3261E]/25 bg-[#FDF3F2] p-4">
              <label className="flex cursor-pointer items-start gap-3 text-sm text-navy-500">
                <input type="checkbox" checked={inscribirSorteo} onChange={(e) => setInscribirSorteo(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-navy-500" />
                <span>
                  <strong className="font-semibold">🎄 Quiero participar en el sorteo de Navidad</strong> con este nombre y
                  teléfono, y acepto las{" "}
                  <Link href="/navidad#bases" target="_blank" className="underline underline-offset-2">bases del sorteo</Link>.
                  Así esta compra ya te suma números.
                </span>
              </label>
            </div>
          )}

          <div className="mt-8">
            <label className="flex items-start gap-3 text-sm text-navy-500">
              <input
                ref={refAceptaTerminos}
                type="checkbox"
                checked={aceptaTerminos}
                onChange={(e) => {
                  setAceptaTerminos(e.target.checked);
                  if (e.target.checked) setErrores((prev) => ({ ...prev, terminos: undefined }));
                }}
                aria-invalid={errores.terminos ? "true" : undefined}
                aria-describedby={errores.terminos ? "err-terminos" : undefined}
                className="mt-0.5 h-5 w-5 shrink-0 accent-navy-500"
              />
              <span>
                Leí y acepto los{" "}
                <Link href="/terminos" target="_blank" className="underline underline-offset-2">términos y condiciones</Link>{" "}
                y la{" "}
                <Link href="/privacidad" target="_blank" className="underline underline-offset-2">política de privacidad</Link>.
              </span>
            </label>
            {errores.terminos && (
              <p id="err-terminos" className="mt-2 text-sm text-red-700">
                {errores.terminos}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={sinWhatsApp || verificando || problemasBloqueantes.length > 0}
            className="mt-6 w-full rounded-full bg-navy-500 py-4 text-sm font-medium text-crema-100 transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-crema-400 disabled:text-navy-300 lg:w-auto lg:px-12"
          >
            {verificando ? "Verificando precios y existencias…" : "Verificar y preparar pedido"}
          </button>
          <p className="mt-3 text-[12.5px] font-light text-navy-400">
            Este paso no cobra nada. Confirmamos existencias y total por WhatsApp; si pagás
            con tarjeta, te enviamos un link de pago seguro de Greenpay.
          </p>
          </fieldset>
          <p role="alert" className="mt-4 text-sm text-red-700">{errorPedido}</p>
        </form>

        <aside className="lg:sticky lg:top-40 lg:self-start">
          <div className="rounded-card border border-crema-400 bg-white p-6">
            <h2 className="text-sm font-medium uppercase tracking-wider text-navy-400">
              Tu pedido
            </h2>
            <ul className="mt-5 space-y-3">
              {comprables.map((i) => (
                <li key={i.sku} className="flex justify-between gap-3 text-sm">
                  <span className="text-navy-400">
                    <span className="text-navy-400">{i.cantidad} ×</span> {i.producto!.nombre}
                    {i.preferencia && <span className="block text-[12.5px] text-navy-500">Preferencia: {i.preferencia}</span>}
                  </span>
                  <span className="shrink-0 text-navy-500">{formatoColones(i.subtotal)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-baseline justify-between border-t border-crema-400 pt-5">
              <span className="text-sm font-medium text-navy-500">Subtotal de productos</span>
              <span className="text-[26px] font-medium text-navy-500">
                {formatoColones(totalComprable)}
              </span>
            </div>
            {comprables.some((i) => i.preferencia) && (
              <p className="mt-4 rounded-lg bg-crema-100 px-3 py-2.5 text-[12.5px] leading-relaxed text-navy-400">
                {LEYENDA_PREFERENCIA}
              </p>
            )}
            <CajaSorteo resumen={resumenSorteo} cargando={cargandoSorteo} mostrarEnvio={entrega === "coordinar"} />
            <p className="mt-3 text-[12.5px] font-light leading-relaxed text-navy-400">
              Este es el subtotal de los productos. Si elegís envío, te confirmamos por WhatsApp la
              cobertura, el costo y el plazo. Antes de que aceptés la compra te enviamos el resumen
              completo: productos, envío, descuentos y total final.
            </p>
            <Link
              href="/carrito"
              className="mt-5 block rounded text-center text-xs text-navy-400 underline underline-offset-2 hover:text-navy-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
            >
              Modificar el carrito
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
