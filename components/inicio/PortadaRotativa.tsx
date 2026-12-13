"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * PORTADA ROTATIVA (12/12/2026, pedido de Oscar): el sorteo y la tienda
 * comparten un solo bloque que cambia cada 5 segundos (antes 10; Oscar, 13/12/2026).
 *
 * Cómo se porta (lo que piden las buenas prácticas de carruseles):
 * - Las vistas se apilan en la misma celda de la grilla: el bloque toma el
 *   alto de la más alta y la página no salta al cambiar.
 * - Se detiene mientras el mouse está encima, mientras algo adentro tiene el
 *   foco (alguien está por tocar un botón) y para siempre si la persona elige
 *   una vista con los puntos: decidió qué quiere ver.
 * - Quien pidió menos movimiento en su teléfono no ve el cambio automático.
 * - La vista que no se ve queda `inert`: no recibe foco ni la lee un lector
 *   de pantalla, pero su texto sigue en la página (Google lo lee igual).
 */
export default function PortadaRotativa({
  vistas, etiquetas, intervalo = 5_000,
}: {
  vistas: ReactNode[];
  etiquetas: string[];
  intervalo?: number;
}) {
  const [activa, setActiva] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [elegida, setElegida] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferencia del sistema, leída al montar
    setQuieto(mq.matches);
    const cambio = () => setQuieto(mq.matches);
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, []);

  useEffect(() => {
    if (vistas.length < 2 || pausa || elegida || quieto) return;
    const t = window.setTimeout(() => setActiva((i) => (i + 1) % vistas.length), intervalo);
    return () => window.clearTimeout(t);
  }, [activa, pausa, elegida, quieto, vistas.length, intervalo]);

  if (vistas.length === 1) return <>{vistas[0]}</>;

  return (
    <section
      ref={raiz}
      aria-roledescription="carrusel"
      aria-label="Portada"
      className="relative"
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
      onFocus={() => setPausa(true)}
      onBlur={(e) => { if (!raiz.current?.contains(e.relatedTarget as Node)) setPausa(false); }}
    >
      <div className="grid">
        {vistas.map((v, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="vista"
            aria-label={`${i + 1} de ${vistas.length}: ${etiquetas[i] ?? ""}`}
            inert={i !== activa}
            className={`flex flex-col justify-start transition lg:justify-center-opacity duration-700 ease-out [grid-area:1/1] motion-reduce:transition-none ${
              i === activa ? "relative z-10 opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {v}
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-2 sm:bottom-5">
        {vistas.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => { setActiva(i); setElegida(true); }}
            aria-label={`Ver ${etiquetas[i] ?? `vista ${i + 1}`}`}
            aria-current={i === activa}
            className="group flex h-8 items-center px-1 focus-visible:outline-none"
          >
            <span
              className={`block h-2 rounded-full transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-navy-500 group-focus-visible:ring-offset-2 ${
                i === activa ? "w-7 bg-navy-500" : "w-2 bg-navy-200 group-hover:bg-navy-300"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
