import BeneficiosCampana from "./BeneficiosCampana";
import BotonCampana from "./BotonCampana";

/**
 * Reemplaza la franja de La manada en la portada mientras el sorteo está
 * abierto (16/11/2026): en vez del 10 % de bienvenida, que el ERP deja de
 * emitir durante la campaña, cuenta cómo sumar números y el envío gratis.
 */
export default function BandaCampana({ zonas }: { zonas: string[] }) {
  return (
    // 12/12/2026: deja de ser una banda navy (la portada tenía tres bloques
    // oscuros). Ahora es una tarjeta clara con el borde rojo del sorteo.
    <section aria-labelledby="titulo-banda-campana" className="bg-white">
      <div className="mx-auto max-w-contenido px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
      <div className="rounded-2xl border border-crema-300 border-t-4 border-t-[#B3261E] bg-crema-50 p-5 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-label font-medium uppercase text-[#B3261E]">Navidad AllPet 2026</p>
            <h2 id="titulo-banda-campana" className="mt-2 font-display text-seccion text-navy-500">Más compras, más chances</h2>
            <p className="mt-2 max-w-xl text-[14.5px] text-navy-400 sm:mt-3 sm:text-[16px]">
              Inscribite gratis. Cada compra te da un número más para el 24 de diciembre.
            </p>
          </div>
          <div className="shrink-0"><BotonCampana href="/navidad#registro" /></div>
        </div>
        {/* En el celular se omite el detalle: está completo en /navidad y
            alargaba la portada casi una pantalla (13/12/2026). */}
        <div className="mt-8 hidden sm:block">
          <BeneficiosCampana zonas={zonas} />
        </div>
      </div>
      </div>
    </section>
  );
}
