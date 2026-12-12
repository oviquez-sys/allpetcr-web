import Link from "next/link";
import { negocio, urlWhatsApp } from "@/lib/negocio";
import { connection } from "next/server";
import { leerCampana } from "@/lib/campanaServidor";
import { fechaLarga, zonasLegibles } from "@/lib/campana";

export const metadata = {
  title: "Envíos y retiro",
  description:
    "Retiro gratis en nuestra tienda de Heredia, entrega el mismo día en Heredia o envío a todo el país por Uber Flash o Correos de Costa Rica. " +
    "Te confirmamos existencias, costo de envío y total antes de que pagués.",
  alternates: { canonical: "/envios" },
};

/**
 * Entregas (auditoría F12-02 y F7-02, 16/10/2026).
 *
 * Todavía no hay tarifas fijas de envío (decisión de los dueños, 16/10/2026):
 * no se publican montos ni plazos que no se puedan sostener. En su lugar, la
 * página dice exactamente qué datos hacen falta para cotizar, qué se responde
 * y que el total completo llega antes de aceptar. Cuando haya tarifas por
 * zona, van en la sección "Envío a domicilio".
 */
export default async function EntregasPage() {
  await connection();
  // Navidad AllPet 2026 (16/11/2026): el envío gratis lo define el ERP
  // (vigencia, monto y zonas). Aquí solo se publica lo que el ERP dice.
  const campana = (await leerCampana()).erp;
  const envioGratis = campana?.activa && campana.envio_gratis?.activo ? campana.envio_gratis : null;
  return <section className="mx-auto max-w-2xl px-6 py-16 text-navy-500">
    <h1 className="font-display text-headline">Así te llega tu pedido</h1>

    {envioGratis && (
      <div className="mt-8 rounded-card border border-[#B3261E]/25 bg-[#FDF3F2] p-5">
        <h2 className="text-xl">🎄 Envío gratis hasta el {fechaLarga(envioGratis.hasta).replace(/ de \d{4}$/, "")}</h2>
        <p className="mt-2 leading-relaxed">
          Si tu pedido web pasa de ₡20.000, te lo llevamos gratis a{" "}
          {envioGratis.zonas.length ? zonasLegibles(envioGratis.zonas).replace(/^Heredia\b/, "Heredia centro") : "nuestra zona de Heredia"}.
          Vale hasta el {fechaLarga(envioGratis.hasta).replace(/ de \d{4}$/, "")}.
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-navy-400">
          Tiene que pasar de ₡20.000 en productos (₡20.000 exactos no califica). Para otras zonas o montos
          menores, te cotizamos el envío.
        </p>
      </div>
    )}

    <h2 className="mt-8 text-xl">Retiralo gratis en la tienda</h2>
    <p className="mt-3 leading-relaxed">Estamos {negocio.direccion.linea}. Te escribimos por WhatsApp cuando tu pedido esté listo, y ahí pasás.</p>
    <p className="mt-3 leading-relaxed">{negocio.horarioTexto}</p>

    <h2 className="mt-8 text-xl">¿Lo necesitás hoy?</h2>
    <p className="mt-3 leading-relaxed">
      Pedí antes de las 4 p.m. (lunes a sábado) y te lo llevamos hoy mismo en Heredia. Te confirmamos la hora por WhatsApp.
    </p>

    <h2 className="mt-8 text-xl">Envío a otras zonas</h2>
    <p className="mt-3 leading-relaxed">
      Fuera de Heredia te lo mandamos por Uber Flash o por Correos de Costa Rica, a cualquier parte del país.
      El costo depende de tu dirección, así que te lo cotizamos en cada pedido. Son 3 pasos:
    </p>
    <ol className="mt-3 list-decimal space-y-3 pl-5 leading-relaxed">
      <li>Elegí <strong>Envío a domicilio</strong> y poné tu dirección.</li>
      <li>Te escribimos por WhatsApp con el costo, si va por Uber Flash o por Correos, y cuándo te llega.</li>
      <li>Si te sirve, aceptás. Si no, lo retirás en la tienda o cancelás sin pagar nada.</li>
    </ol>
    <p className="mt-3 leading-relaxed">
      El subtotal del carrito es solo de productos; el envío va aparte.
    </p>

    <h2 className="mt-8 text-xl">Confirmación y pago</h2>
    <ol className="mt-3 list-decimal space-y-3 pl-5">
      <li>Agregá los productos y revisá las cantidades en el carrito.</li>
      <li>Completá tus datos y verificá los precios y existencias.</li>
      <li>Revisá el mensaje preparado y envialo por WhatsApp.</li>
      <li>Coordiná con la tienda la entrega, el total y el medio de pago.</li>
      <li>Si pagás con tarjeta, te enviamos un link de pago seguro de Greenpay por el total que aceptaste.</li>
    </ol>
    <p className="mt-5">En la web no pagás nada. Si pagás con tarjeta, es por un link seguro de Greenpay; nosotros no guardamos datos de tarjetas.</p>
    {campana?.activa && (
      <p className="mt-3">
        Si participás en el <Link href="/navidad" className="underline underline-offset-2">sorteo de Navidad</Link>,
        cada compra te suma números al cobrarse, y las de más de ₡20.000 te dan uno de bono.
      </p>
    )}
    <p className="mt-3">
      ¿Tenés un código de <Link href="/manada" className="underline underline-offset-2">La manada</Link>?
      Escribilo al confirmar el pedido y te confirmamos el total con el descuento antes de que pagués.
    </p>
    <a href={urlWhatsApp("Hola, tengo una consulta sobre un envío") || "/contacto"} target="_blank" rel="noopener noreferrer" className="mt-8 inline-block rounded-full bg-navy-500 px-6 py-3 text-white">Preguntanos por WhatsApp</a>
  </section>;
}
