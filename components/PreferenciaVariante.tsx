"use client";

import { useEffect, useState } from "react";
import { useCarrito } from "@/lib/carrito";
import {
  guardarPendiente, LEYENDA_PREFERENCIA, MAX_PREFERENCIA, type TipoPreferencia,
} from "@/lib/preferencias";

/**
 * «¿Algún color o talla en especial?» en la ficha (11/12/2026). Lo escrito lo
 * toma «Agregar al carrito»; si el producto ya está en el carrito, se
 * actualiza ahí mismo.
 */
export default function PreferenciaVariante({ sku, tipo }: { sku: string; tipo: TipoPreferencia }) {
  const { lineas, listo, cambiarPreferencia } = useCarrito();
  const enCarrito = lineas.find((l) => l.sku === sku);
  const [texto, setTexto] = useState("");
  const [tocado, setTocado] = useState(false);

  // Si ya estaba en el carrito con una preferencia, se muestra esa.
  useEffect(() => {
    if (!listo || tocado) return;
    const guardada = enCarrito?.preferencia ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- copia única de lo guardado al hidratar
    setTexto(guardada);
    guardarPendiente(sku, guardada);
  }, [listo, tocado, enCarrito?.preferencia, sku]);

  const cambiar = (v: string) => {
    setTocado(true);
    setTexto(v);
    guardarPendiente(sku, v);
    if (enCarrito) cambiarPreferencia(sku, v);
  };

  const id = `pref-${sku}`;
  const titulo = tipo === "color-talla" ? "¿Algún color o talla en especial?" : "¿Algún color en especial?";
  const ejemplo = tipo === "color-talla" ? "Ej.: azul, talla M" : "Ej.: azul, o «1 azul y 1 rojo»";
  return (
    <div className="mt-6 max-w-md">
      <label htmlFor={id} className="block text-sm font-medium text-navy-500">
        {titulo} <span className="font-normal text-navy-400">(opcional)</span>
      </label>
      <input
        id={id}
        type="text"
        value={texto}
        maxLength={MAX_PREFERENCIA}
        onChange={(e) => cambiar(e.target.value)}
        placeholder={ejemplo}
        autoComplete="off"
        aria-describedby={`${id}-ayuda`}
        className="mt-1.5 w-full rounded-lg border border-crema-500 bg-white px-3.5 py-2.5 text-[16px] text-navy-500 outline-none transition-colors placeholder:text-navy-200 focus-visible:border-navy-500 focus-visible:ring-2 focus-visible:ring-navy-500/30"
      />
      <p id={`${id}-ayuda`} className="mt-2 text-[13px] leading-relaxed text-navy-400">
        {LEYENDA_PREFERENCIA}
      </p>
      {enCarrito && texto.trim() && (
        <p className="mt-1 text-[12.5px] font-medium text-emerald-700">Guardado en tu carrito.</p>
      )}
    </div>
  );
}
