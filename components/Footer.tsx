import Link from "next/link";
import { negocio, direccionCompleta, faltante } from "@/lib/negocio";
import { ESPECIES, hrefEspecie } from "@/lib/navegacion";
import Marca from "./Marca";

// Los enlaces de "Comprar" salen de lib/navegacion.ts, no escritos a mano.
//
// Antes apuntaban a /catalogo?c=perros, ?c=gatos, ?c=higiene y ?c=accesorios:
// ninguna de esas categorías existe en data/categorias.json, así que el filtro
// se ignoraba en silencio y el visitante veía el catálogo completo sin
// entender por qué. El comentario anterior decía que ya se había corregido —
// no era así, solo se cambió un nombre inexistente por otros cuatro.
//
// Compartir la fuente con el encabezado hace que el error no pueda repetirse:
// si un enlace se rompe, se rompe en un solo lugar y se nota.
const columnas = [
  {
    titulo: "Comprar",
    enlaces: [
      ...ESPECIES.map((s) => ({ href: hrefEspecie(s.clave), label: s.label })),
      { href: "/catalogo", label: "Todo el catálogo" },
    ],
  },
  {
    // Cada enlace apunta a una página con contenido propio y vigente.
    titulo: "Te ayudamos",
    enlaces: [
      { href: "/contacto", label: "Contacto" },
      { href: "/envios", label: "Envíos y retiro" },
      { href: "/devoluciones", label: "Cambios y devoluciones" },
      { href: "/terminos", label: "Términos y condiciones" },
      { href: "/privacidad", label: "Política de privacidad" },
    ],
  },
  {
    titulo: "AllPet",
    enlaces: [
      { href: "/sobre-nosotros", label: "Sobre nosotros" },
      { href: "/manada?o=web-pie", label: "🐾 Unite a la manada" },
    ],
  },
];

export default function Footer() {
  const direccion = direccionCompleta();
  const enlace =
    "rounded transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dorado-400 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-600";

  return (
    <footer className="superficie-navy-plana pb-20 text-crema-200 lg:pb-0">
      <div className="franja-dorada" aria-hidden="true" />
      <div className="mx-auto max-w-contenido px-6 py-10 sm:py-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:gap-9 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          {/* Celular: la marca y los datos a todo lo ancho; los enlaces en dos
              columnas para que el pie no ocupe tres pantallas (13/12/2026). */}
          <div className="col-span-2 sm:col-span-1">
            {/* Sobre navy, el azul del logo desaparecería y el dorado solo
                quedaría flotando. La versión monocroma resuelve el contraste
                sin inventar una variante de marca que no existe. */}
            <Marca variante="horizontal" monocromo className="h-7 w-auto text-white" />
            <p className="mt-4 max-w-xs text-sm font-light leading-relaxed text-navy-100">
              Todo para ellos en un solo lugar. Tienda de perros y gatos en
              Heredia, con pedidos en línea todos los días.
            </p>

            {/* NAP (nombre, dirección, teléfono). Es la señal principal del
                posicionamiento local, y debe ser idéntica en todas partes:
                por eso sale de lib/negocio.ts y no está escrita a mano. */}
            <address className="mt-5 space-y-1.5 text-sm font-light not-italic text-navy-100">
              {direccion && <p>{direccion}</p>}
              {!faltante(negocio.telefonoVisible) && (
                <p>
                  <a href={`tel:${String(negocio.telefonoVisible).replace(/\D/g, "")}`} className={enlace}>
                    {negocio.telefonoVisible}
                  </a>
                </p>
              )}
              {!faltante(negocio.correo) && (
                <p>
                  <a href={`mailto:${negocio.correo}`} className={enlace}>
                    {negocio.correo}
                  </a>
                </p>
              )}
              {!faltante(negocio.horarioTexto) && <p>{negocio.horarioTexto}</p>}
            </address>

            {/* Redes oficiales (23/12/2026): salen de negocio.redes; solo se
                pintan las que tengan URL cargada. */}
            {(!faltante(negocio.redes.instagram) || !faltante(negocio.redes.facebook)) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-5 text-sm font-medium text-white">
                {!faltante(negocio.redes.instagram) && (
                  <a href={negocio.redes.instagram} target="_blank" rel="noopener noreferrer" className={enlace}>
                    Instagram ↗
                  </a>
                )}
                {!faltante(negocio.redes.facebook) && (
                  <a href={negocio.redes.facebook} target="_blank" rel="noopener noreferrer" className={enlace}>
                    Facebook ↗
                  </a>
                )}
              </div>
            )}
          </div>

          {columnas.map((col) => (
            <div key={col.titulo}>
              <h2 className="text-sm font-medium text-white">{col.titulo}</h2>
              <ul className="mt-3 space-y-2 text-sm font-light text-navy-100">
                {col.enlaces.map((e, i) => (
                  <li key={`${e.href}-${i}`}>
                    <Link href={e.href} className={enlace}>
                      {e.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-8 border-t border-navy-400/40 pt-6 text-xs text-navy-200 sm:mt-12">
          {/* 28/10/2026: antes decía "Cédula jurídica 3-102-969361 · 3-102-969361
              Sociedad de Responsabilidad Limitada" (el número dos veces seguidas).
              La razón social ES el número de cédula (sociedad numerada). */}
          © {new Date().getFullYear()} {negocio.nombre}
          {!faltante(negocio.cedulaJuridica) && ` · ${negocio.cedulaJuridica} S.R.L.`}
        </p>
      </div>
    </footer>
  );
}
