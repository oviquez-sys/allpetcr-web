import Image from "next/image";
import Link from "next/link";
import { Flecha } from "./BloqueEditorial";

/**
 * Tercera vista de la portada rotativa (12/12/2026, pedido de Oscar: «esta
 * imagen podés mezclarla con las de la portada; ahí abajo no hace nada»).
 * Antes era la banda de pantalla completa «La calle es de los dos» a mitad de
 * página. Misma estructura que PortadaTienda para que las vistas midan
 * parecido y la portada no salte al rotar.
 */
export default function PortadaPaseo({ href }: { href: string }) {
  return (
    <div className="bg-white">
      <div className="mx-auto grid max-w-contenido items-center gap-5 px-4 pb-14 pt-5 sm:px-6 sm:pb-16 sm:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:py-14">
        <div className="relative order-1 aspect-[2/1] overflow-hidden rounded-2xl bg-navy-500 lg:order-2 lg:aspect-[16/10]">
          <Image
            src="/categorias/paseo.jpg"
            alt="Persona paseando a su perro con correa al atardecer"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[50%_60%]"
          />
        </div>

        <div className="order-2 lg:order-1">
          <p className="text-label font-medium uppercase tracking-[0.16em] text-dorado-700">
            Paseo
          </p>
          <h2 className="mt-3 font-display text-[2rem] leading-[1.05] text-navy-500 sm:text-[3rem] lg:text-[3.6rem]">
            La calle es de los dos.
          </h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-navy-400 sm:mt-4 sm:text-[17px]">
            Correas, arneses y collares que aguantan el paseo diario.
          </p>
          <div className="mt-5 sm:mt-6">
            <Link
              href={href}
              className="inline-flex items-center gap-2.5 rounded-full bg-navy-500 px-7 py-3.5 text-sm font-medium text-white transition-colors hover:bg-navy-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
            >
              Elegir correa o arnés
              <Flecha className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
