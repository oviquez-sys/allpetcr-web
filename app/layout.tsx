import type { Metadata } from "next";
import Script from "next/script";
import { analiticaActiva, ORIGEN_SCRIPT_ANALITICA, TOKEN_ANALITICA } from "@/lib/analitica";
import "./globals.css";
import NavBar from "@/components/NavBar";
import Footer from "@/components/Footer";
import AvisoConfiguracion from "@/components/AvisoConfiguracion";
import AvisoRecompra from "@/components/AvisoRecompra";
import RecordarOrigen from "@/components/RecordarOrigen";
import BotonWhatsAppFlotante from "@/components/BotonWhatsAppFlotante";
import AvisoAgregado from "@/components/AvisoAgregado";
import { ProveedorCarrito } from "@/lib/carrito";
import { negocio, faltante } from "@/lib/negocio";
import { construirNavegacion } from "@/lib/navegacion";
import { getNavegacion, getResumenOfertas } from "@/lib/navegacionServidor";
import { sitioIndexable } from "@/lib/sitio";
import { frasePorcentaje, regaliaVigente } from "@/lib/regaliaPublica";
import { leerCampana } from "@/lib/campanaServidor";
import { estadoCampana } from "@/lib/campana";

const titulo = "AllPetcr.com | Tienda de mascotas en Heredia";
/** Imagen al compartir el sitio (auditoría F8-01): foto de la portada con el
 *  logo, 1200×630, el tamaño que piden WhatsApp, Facebook e Instagram. Si se
 *  reemplaza, usar un nombre de archivo nuevo: las redes guardan la anterior
 *  en caché por URL. */
const imagenCompartir = {
  // 27/10/2026: la fachada real de la tienda (antes, una escena generada).
  url: "/compartir/allpet-fachada-1200x630.jpg",
  width: 1200,
  height: 630,
  alt: "Fachada de la tienda AllPetcr.com en Heredia, con su rótulo y la vitrina",
};

const descripcion =
  "Tienda de perros y gatos en Heredia: alimento, accesorios e higiene. " +
  "Entrega hoy en Heredia si pedís antes de las 4 p.m. y envíos a todo el país.";

export const metadata: Metadata = {
  // Sin metadataBase, Next no puede resolver las URLs absolutas que necesitan
  // las vistas previas al compartir (WhatsApp, Facebook) ni las canónicas.
  metadataBase: new URL(negocio.sitioUrl),
  title: { default: titulo, template: "%s | AllPetcr.com" },
  description: descripcion,
  applicationName: "AllPetcr.com",
  openGraph: {
    type: "website",
    locale: "es_CR",
    url: negocio.sitioUrl,
    siteName: "AllPetcr.com",
    title: titulo,
    description: descripcion,
    images: [imagenCompartir],
  },
  twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [imagenCompartir] },
  robots: { index: sitioIndexable, follow: sitioIndexable },
  formatDetection: { telephone: true },
};

/** Datos estructurados del negocio: es lo que permite a Google mostrar la
 *  tienda en el mapa y en el panel lateral. Solo se emiten los campos que
 *  están completos — publicar un esquema con datos inventados es peor que no
 *  publicarlo. */
function esquemaNegocio() {
  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "PetStore",
    name: negocio.nombre,
    description: descripcion,
    url: negocio.sitioUrl,
    // 13/12/2026: logo y foto para Google (el resultado de búsqueda mostraba
    // un ícono recortado). El logo es el isotipo sobre fondo blanco, sin
    // cambiarle nada (regla de marca de Oscar).
    logo: `${negocio.sitioUrl}/marca/allpetcr-logo-512.png`,
    image: `${negocio.sitioUrl}/portada/allpet-fachada-heredia.jpg`,
    currenciesAccepted: "CRC",
    areaServed: { "@type": "Country", name: "Costa Rica" },
  };
  if (!faltante(negocio.telefonoVisible)) base.telephone = negocio.telefonoVisible;
  if (!faltante(negocio.correo)) base.email = negocio.correo;
  if (!faltante(negocio.direccion.linea)) {
    base.address = {
      "@type": "PostalAddress",
      streetAddress: negocio.direccion.linea,
      addressLocality: negocio.direccion.canton,
      addressRegion: negocio.direccion.provincia,
      addressCountry: "CR",
    };
  }
  if (negocio.direccion.lat !== null && negocio.direccion.lng !== null) {
    base.geo = {
      "@type": "GeoCoordinates",
      latitude: negocio.direccion.lat,
      longitude: negocio.direccion.lng,
    };
  }
  if (negocio.horario.length > 0) {
    base.openingHoursSpecification = negocio.horario.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h.dias,
      opens: h.abre,
      closes: h.cierra,
    }));
  }
  // Datos de pago y enlace a Maps verificados (ayudan a Google a entender la
  // tienda local; los métodos de pago son los mismos del checkout).
  base.priceRange = "₡";
  base.paymentAccepted = "SINPE Móvil, tarjeta de crédito/débito, efectivo";
  if (!faltante(negocio.resenasUrl)) base.hasMap = negocio.resenasUrl;
  const redes = [negocio.redes.instagram, negocio.redes.facebook].filter((u) => typeof u === "string" && u.trim().length > 0);
  if (redes.length > 0) base.sameAs = redes;
  return base;
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const navegacion = await getNavegacion()
    .catch(() => construirNavegacion([], []));
  return (
    <html lang="es-CR">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(esquemaNegocio()) }}
        />
      </head>
      <body>
        <ProveedorCarrito>
          {/* Salto al contenido: sin esto, quien navega con teclado tiene que
              recorrer toda la cabecera en cada página (WCAG 2.4.1). */}
          <a
            href="#contenido"
            className="sr-only rounded-full focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-navy-500 focus:px-5 focus:py-3 focus:text-sm focus:font-medium focus:text-crema-100 focus:outline-none focus:ring-2 focus:ring-dorado-400 focus:ring-offset-2"
          >
            Saltar al contenido
          </a>
          <AvisoConfiguracion />
          <RecordarOrigen />
          <NavBar navegacion={navegacion} fraseManada={frasePorcentaje(await regaliaVigente())}
            ofertas={await getResumenOfertas().catch(() => null)}
            campana={estadoCampana(await leerCampana())} />
          <AvisoRecompra />
          <main id="contenido" className="min-h-screen">
            {children}
          </main>
          <Footer />
          <BotonWhatsAppFlotante />
          <AvisoAgregado />
        </ProveedorCarrito>
        {/* Medición de visitas sin cookies (lib/analitica.ts). Se carga
            después de que la página ya se puede usar: no frena a nadie. */}
        {analiticaActiva && (
          <Script
            src={`${ORIGEN_SCRIPT_ANALITICA}/beacon.min.js`}
            strategy="afterInteractive"
            data-cf-beacon={JSON.stringify({ token: TOKEN_ANALITICA })}
          />
        )}
      </body>
    </html>
  );
}
