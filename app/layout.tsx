import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { I18nProvider } from "@/lib/i18n/context";
import RpBrandSeal from "@/app/components/RpBrandSeal";
import GlobalBackButton from "@/components/navigation/GlobalBackButton";

const siteUrl = "https://www.recrutement-prive.com";
// Use the original, approved brand artwork rather than a recreated social card.
const shareImage = "https://www.recrutement-prive.com/visuals/rp-global-partners.jpeg?v=20261210";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Recrutement Privé | Cabinet de recrutement",
  description:
    "Cabinet de recrutement et chasse de talents. Nous connectons les entreprises aux compétences qui font avancer leurs projets, en France et à l’international.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Recrutement Privé",
    locale: "fr_FR",
    title: "Recrutement Privé | Cabinet de recrutement",
    description:
      "Le talent n’a pas de frontières. Recrutement, chasse de profils et solutions pour les entreprises.",
    images: [
      {
        url: shareImage,
        alt: "Recrutement Privé – Visuel officiel RP Global Partners",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Recrutement Privé | Cabinet de recrutement",
    description:
      "Le talent n’a pas de frontières. Recrutement, chasse de profils et solutions pour les entreprises.",
    images: [shareImage],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <I18nProvider>{children}<GlobalBackButton /><RpBrandSeal /></I18nProvider>
      </body>
    </html>
  );
}
