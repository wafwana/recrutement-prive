// Recherche globale OWNER : dès l'entrée dans la plateforme, retrouver
// facilement toute recherche, tout dossier, toute fiche (offre, candidat,
// entreprise, prospect signalé) et diriger la plateforme sans chercher
// dans les menus. Principe valable pour toute recherche, pas seulement
// le Domaine des Cigognes (premier test OWNER du 02/01/2027).
import { CIGOGNES } from "./domaine-des-cigognes";

export type ResultatRecherche = {
  type: "prospect" | "offre" | "entreprise" | "candidat" | "profil";
  titre: string;
  detail: string;
  href: string;
  action: string;
};

export function normaliserRecherche(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export function correspondRecherche(requete: string, ...champs: (string | null | undefined)[]): boolean {
  const q = normaliserRecherche(requete);
  if (!q) return false;
  const cible = normaliserRecherche(champs.filter(Boolean).join(" "));
  return q.split(/\s+/).every((mot) => cible.includes(mot));
}

// Dossiers prospects signalés par l'OWNER, épinglés en tête de l'accueil
// tant qu'ils sont actifs : retrouvables en un coup d'œil dès l'entrée.
export function dossiersEpingles(): ResultatRecherche[] {
  return [
    {
      type: "prospect",
      titre: `${CIGOGNES.companyName} — ${CIGOGNES.title}`,
      detail: `${CIGOGNES.city} ${CIGOGNES.postalCode} · ${CIGOGNES.activity} · besoin signalé le 02/01/2027, aperçu de prospection prêt, envoi après validation OWNER`,
      href: "/espace/owner/ines/trouvailles",
      action: "Ouvrir le dossier et lancer le processus",
    },
  ];
}

export function rechercherDossiers(
  requete: string,
  donnees: {
    jobs: { id: string; title: string; companyName: string }[];
    companies: { id: string; name: string }[];
    users: { id: string; name: string | null; email: string; role: string }[];
    sourced: { id: string; name: string | null; source: string }[];
  },
): ResultatRecherche[] {
  const resultats: ResultatRecherche[] = [];
  for (const dossier of dossiersEpingles()) {
    if (correspondRecherche(requete, dossier.titre, dossier.detail, CIGOGNES.skills.join(" "))) resultats.push(dossier);
  }
  for (const job of donnees.jobs) {
    if (correspondRecherche(requete, job.title, job.companyName))
      resultats.push({ type: "offre", titre: job.title, detail: job.companyName, href: "/espace/owner/offres-vivier", action: "Travailler cette offre" });
  }
  for (const company of donnees.companies) {
    if (correspondRecherche(requete, company.name))
      resultats.push({ type: "entreprise", titre: company.name, detail: "Entreprise enregistrée", href: `/espace/owner?entreprise=${company.id}#entreprises`, action: "Ouvrir la fiche entreprise" });
  }
  for (const user of donnees.users) {
    if (correspondRecherche(requete, user.name, user.email, user.role))
      resultats.push({ type: "candidat", titre: user.name || user.email, detail: user.role, href: "/espace/owner/candidats", action: "Ouvrir la fiche candidat" });
  }
  for (const profil of donnees.sourced) {
    if (correspondRecherche(requete, profil.name, profil.source))
      resultats.push({ type: "profil", titre: profil.name || "Profil sans nom", detail: profil.source, href: "/espace/owner/sourcing", action: "Travailler ce profil" });
  }
  return resultats.slice(0, 30);
}
