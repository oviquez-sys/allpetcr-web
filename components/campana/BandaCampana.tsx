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
      <div className="mx-auto max-w-contenido px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-2xl border border-crema-300 border-t-4 border-t-[#B3261E] bg-crema-50 p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-label font-medium uppercase text-[#B3261E]">Navidad AllPet 2026</p>
            <h2 id="titulo-banda-campana" className="mt-2 font-display text-seccion text-navy-500">Más compras, más números</h2>
            <p className="mt-3 max-w-xl text-[16px] text-navy-400">
              Registrate gratis y cada compra te acerca a la canasta. El sorteo es el 24 de diciembre.
            </p>
          </div>
          <div className="shrink-0"><BotonCampana href="/navidad#registro" /></div>
        </div>
        <div className="mt-8">
          <BeneficiosCampana zonas={zonas} />
        </div>
      </div>
      </div>
    </section>
  );
}
