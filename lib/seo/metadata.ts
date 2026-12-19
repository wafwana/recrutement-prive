import type { Metadata } from "next";

export const SITE_URL = "https://www.recrutement-prive.com";
// Image officielle HERO/marque, inchangée, utilisée par tous les canaux de partage.
export const SHARE_IMAGE = `${SITE_URL}/visuals/rp-global-partners.jpeg?v=20261210`;

export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: `${SITE_URL}${path}`,
      siteName: "Recrutement Privé",
      locale: "fr_FR",
      title,
      description,
      images: [{ url: SHARE_IMAGE, width: 1364, height: 768, type: "image/jpeg", alt: "Recrutement Privé – Visuel officiel RP Global Partners" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
