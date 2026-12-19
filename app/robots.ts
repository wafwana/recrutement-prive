import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Espaces privés et API jamais indexés : aucune donnée exposée aux moteurs.
      disallow: ["/api/", "/espace/", "/owner/", "/connexion", "/mot-de-passe-oublie", "/reinitialisation-mot-de-passe", "/maintenance"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
