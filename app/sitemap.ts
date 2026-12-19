import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/metadata";

// Pages publiques uniquement, chacune rebondissant vers une action rentable.
const ROUTES: Array<[string, number]> = [
  ["/", 1],
  ["/offres", 0.9],
  ["/apport-affaires", 0.9],
  ["/solutions-technologiques", 0.8],
  ["/formation-ia", 0.8],
  ["/matching", 0.8],
  ["/inscription", 0.8],
  ["/inscription/entreprise", 0.8],
  ["/qui-sommes-nous", 0.7],
  ["/engagements", 0.7],
  ["/contact", 0.7],
  ["/mentions-legales", 0.3],
  ["/politique-confidentialite", 0.3],
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map(([path, priority]) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/offres" ? "daily" : "weekly",
    priority,
  }));
}
