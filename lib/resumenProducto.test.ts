import { describe, expect, it } from "vitest";
import { productoParaResumen, resumirProductos } from "./resumenProducto";
import { resolverCarrito } from "./carrito";
import type { Producto } from "./types";

const completo: Producto = {
  sku: "ABC-1",
  nombre: "Alimento de prueba",
  categoria_id: 188,
  presentacion: "3 kg",
  descripcion: "Descripción larga de varios renglones que no se pinta en el carrito.",
  etiquetas: "perro comida adulto",
  mascota: "Perro",
  imagen: "/img.webp",
  precio_venta: 12500,
  precio_antes: 14000,
  oferta: { pct: 11, nombre: "Promo", hasta: "2026-12-24", en_ofertas: true },
  disponible: true,
  marca: "Prueba",
  solo_consulta: null,
  destacado_home: true,
  ficha_alimento: null,
};

describe("productoParaResumen", () => {
  it("quita textos pesados pero conserva los campos que usa el carrito", () => {
    const r = productoParaResumen(completo);
    expect(r.descripcion).toBe("");
    expect(r.etiquetas).toBeUndefined();
    expect(r).toMatchObject({
      sku: "ABC-1",
      nombre: "Alimento de prueba",
      precio_venta: 12500,
      precio_antes: 14000,
      oferta: completo.oferta,
      disponible: true,
      imagen: "/img.webp",
    });
    expect(r.solo_consulta).toBeUndefined();
    expect(r.etiquetas).toBeUndefined();
    expect(r.marca).toBeUndefined();
    expect(productoParaResumen({ ...completo, solo_consulta: "talla" }).solo_consulta).toBe("talla");
  });

  it("resolverCarrito calcula exactamente el mismo total y estado", () => {
    const lineas = [{ sku: completo.sku, nombreGuardado: completo.nombre, cantidad: 2, precioGuardado: completo.precio_venta }];
    const a = resolverCarrito(lineas, [completo]);
    const b = resolverCarrito(lineas, resumirProductos([completo]));
    expect(b.total).toBe(a.total);
    expect(b.hayProblemas).toBe(a.hayProblemas);
  });
});
