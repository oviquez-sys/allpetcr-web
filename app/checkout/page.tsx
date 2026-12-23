import { connection } from "next/server";
import CheckoutCliente from "@/components/CheckoutCliente";
import { getProductosPublico } from "@/lib/data";
import { resumirProductos } from "@/lib/resumenProducto";
import { regaliaVigente } from "@/lib/regaliaPublica";
import { leerCampana } from "@/lib/campanaServidor";
import { estadoCampana } from "@/lib/campana";

export const metadata = {
  title: "Confirmar pedido",
  description: "Completá tus datos y enviá el pedido.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  // Siempre en cada visita: la compilación no tiene ERP (16/11/2026).
  await connection();
  // 23/12/2026 (auditoría CRO/velocidad): antes acá se llamaba `getProductos()`
  // SIN respaldo y sin caché: si el ERP tardaba o fallaba, /checkout se caía
  // con pantalla 503 justo cuando el cliente ya quería comprar. Ahora la
  // página pinta al instante con la copia compartida de 60 s y el precio real
  // se verifica EN VIVO al confirmar en POST /api/checkout (CheckoutCliente
  // además avisa si algún precio cambió y pide confirmarlo antes de enviar).
  const [productos, regalia, campana] = await Promise.all([getProductosPublico(), regaliaVigente(), leerCampana()]);
  const campanaAbierta = estadoCampana(campana) === "abierta" && campana.conectado;
  const porcentaje = regalia?.activa && regalia.porcentaje ? regalia.porcentaje : null;
  return <CheckoutCliente productos={resumirProductos(productos)} porcentajeManada={porcentaje}
    manadaSinAlimentos={!!regalia?.excluye_alimentos}
    campana={campanaAbierta ? { zonas: campana.erp?.envio_gratis?.zonas ?? [] } : null} />;
}
