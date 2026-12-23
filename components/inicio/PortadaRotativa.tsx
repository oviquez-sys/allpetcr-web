"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * PORTADA ROTATIVA: el sorteo, la tienda y el paseo comparten un solo bloque
 * que la persona cambia con los puntos de abajo.
 *
 * Auditoría CRO/velocidad (diciembre 2026): se DESACTIVA el cambio automático
 * por defecto (`intervalo = 0`; se puede reactivar pasando milisegundos).
 * Por qué: con autoplay cada 5 s, el LCP móvil medido en producción subía a
 * ~7,5 s (Google pide <2,5 s) porque el carrusel seguía pintando láminas
 * nuevas; además contradecía DESIGN.md («no autoplay carousel») y durante
 * la transición de 700 ms se veían dos títulos y dos botones superpuestos.
 *
 * Cómo se porta (buenas prácticas de carruseles):
 * - Las vistas se apilan en la misma celda de la grilla: el bloque toma el
 *   alto de la más alta y la página no salta al cambiar.
 * - Los puntos van en flujo normal debajo de la lámina (no en `absolute`),
 *   para que nunca tapen botones ni texto en pantallas chicas.
 * - La vista que no se ve queda `inert` y `aria-hidden`: no recibe foco ni la
 *   lee un lector de pantalla, pero su texto sigue en el HTML (Google lo lee).
 */
export default function PortadaRotativa({
  vistas, etiquetas, intervalo = 0,
}: {
  vistas: ReactNode[];
  etiquetas: string[];
  /** Milisegundos para rotar solo; 0 (por defecto) = solo cambio manual. */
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
    if (intervalo <= 0 || vistas.length < 2 || pausa || elegida || quieto) return;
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
            aria-hidden={i !== activa}
            className={`flex flex-col justify-start transition-opacity duration-700 ease-out [grid-area:1/1] lg:justify-center motion-reduce:transition-none ${
              i === activa ? "relative z-10 opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {v}
          </div>
        ))}
      </div>

      <div className="flex justify-center gap-1 bg-white pb-4 pt-1 sm:pb-5">
        {vistas.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => { setActiva(i); setElegida(true); }}
            aria-label={`Ver ${etiquetas[i] ?? `vista ${i + 1}`}`}
            aria-current={i === activa}
            className="group flex h-11 min-w-11 items-center justify-center px-1 focus-visible:outline-none"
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
