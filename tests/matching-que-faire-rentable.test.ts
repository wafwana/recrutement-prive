import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync("app/espace/owner/matching/page.tsx", "utf8");

describe("matching offre : que faire maintenant rentable, pas de cul-de-sac", () => {
  it("affiche le panneau d'actions concrètes sur chaque offre", () => {
    expect(page).toContain("Que faire maintenant, concrètement et rentable");
    expect(page).toContain("Envoyer le candidat anonymisé");
    expect(page).toContain("Chercher des candidats adaptés (rematching + sourcing élargi)");
    expect(page).toContain("Prospecter");
    expect(page).toContain("Préparer contrat et prix");
    expect(page).toContain("TrouvailleDecisionButtons");
  });
  it("n'envoie pas un candidat faible tel quel", () => {
    expect(page).toContain("best >= 50");
    expect(page).toContain("ne l’envoyez pas tel quel");
  });
});
