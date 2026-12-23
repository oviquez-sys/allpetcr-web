import { connection } from "next/server";
import CarritoCliente from "@/components/CarritoCliente";
import { getProductosPublico } from "@/lib/data";
import { resumirProductos } from "@/lib/resumenProducto";
import { leerCampana } from "@/lib/campanaServidor";
import { estadoCampana } from "@/lib/campana";

export const metadata = {
  title: "Tu carrito",
  description: "Revisá tu pedido antes de enviarlo.",
  robots: { index: false, follow: true },
};

export default async function CarritoPage() {
  // Siempre en cada visita: la compilación no tiene ERP (16/11/2026).
  await connection();
  // 23/12/2026 (auditoría CRO/velocidad): se usa la copia compartida de 60 s
  // (`getProductosPublico`, stale-while-revalidate) en vez de consultar el ERP
  // en vivo y bloquear el render. Antes /carrito tardaba 3,5–6 s de TTFB bajo
  // solo 4 visitas simultáneas y a veces respondía 503. Ver un carrito no
  // compromete ningún precio: el checkout sigue verificando precio y stock
  // EN VIVO en /api/checkout antes de armar el pedido de WhatsApp.
  // Además se pasan objetos recortados (`resumirProductos`) sin descripción
  // ni etiquetas para bajar el HTML inicial de ~900 KB a menos de la mitad.
  const [productos, campana] = await Promise.all([getProductosPublico(), leerCampana()]);
  return <CarritoCliente productos={resumirProductos(productos)} campanaAbierta={estadoCampana(campana) === "abierta"} />;
}
