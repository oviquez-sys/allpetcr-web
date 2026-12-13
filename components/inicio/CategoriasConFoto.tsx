import Image from "next/image";
import Link from "next/link";

export interface CategoriaConFoto {
  id: number;
  nombre: string;
  href: string;
  total: number;
  imagen: string | null;
}

/**
 * TODO LO QUE HAY, DE UN VISTAZO (17/11/2026)
 *
 * Una fila con cada categoría y la foto de un producto real de ella. Baymard
 * (estudio de portadas de tiendas en línea) encontró que quien no ve un tipo
 * de producto en la portada supone que no se vende, y que en el celular pasa
 * más, porque el menú no está a la vista. Recomiendan mostrar al menos 40 %
 * de los tipos de producto. Con esta fila se ven todos.
 *
 * Celular (13/12/2026, pedido de Oscar: «no me gusta que haya que desplazar
 * para ver más opciones»): grilla de 4 columnas, todo a la vista. Antes era
 * una fila que se deslizaba de lado. Compu: grilla de siete columnas.
 *
 * La foto sale del catálogo (lib en app/page.tsx elige un producto con foto
 * de cada categoría), así que no hay fotos que mantener a mano.
 */
export default function CategoriasConFoto({ categorias }: { categorias: CategoriaConFoto[] }) {
  if (categorias.length < 3) return null;
  return (
    <ul className="grid grid-cols-4 gap-x-2.5 gap-y-4 sm:grid-cols-5 sm:gap-x-4 lg:grid-cols-7 lg:gap-y-6">
      {categorias.map((c) => (
        <li key={c.id} className="min-w-0">
          <Link
            href={c.href}
            className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-2"
          >
            <span className="marco-foto relative block aspect-square overflow-hidden rounded-xl sm:rounded-2xl">
              {c.imagen && (
                <Image
                  src={c.imagen}
                  alt=""
                  fill
                  loading="lazy"
                  sizes="(min-width: 1024px) 240px, 25vw"
                  className="object-contain p-[12%] transition-transform duration-300 ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
                />
              )}
            </span>
            <span className="mt-1.5 block text-center text-[11.5px] font-medium leading-tight text-navy-500 sm:mt-2 sm:text-sm">
              {c.nombre}
            </span>
            <span className="hidden text-center text-xs text-navy-400 tabular-nums sm:block">{c.total}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
