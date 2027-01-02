import { describe, expect, it } from "vitest";
import {
  rebondsStagnation,
  stagnationDedupeTitle,
  stagnationMessage,
  stagnationTotal,
  type StagnationCounts,
} from "@/lib/owner/anti-stagnation";

const zero: StagnationCounts = {
  offresEnAttente: 0,
  dossiersSansProposition: 0,
  propositionsPretesNonEnvoyees: 0,
  propositionsSansReponse: 0,
  profilsEnAttente: 0,
  entreprisesSansProspection: 0,
};

describe("anti-stagnation : rien ne reste dans un coin", () => {
  it("aucune attente = aucun rebond, total zéro", () => {
    expect(stagnationTotal(zero)).toBe(0);
    expect(rebondsStagnation(zero)).toEqual([]);
  });

  it("chaque attente a son rebond rentable avec geste exact", () => {
    const counts = { ...zero, offresEnAttente: 43, dossiersSansProposition: 5, propositionsPretesNonEnvoyees: 3, propositionsSansReponse: 2, profilsEnAttente: 92, entreprisesSansProspection: 7 };
    const rebonds = rebondsStagnation(counts);
    expect(rebonds).toHaveLength(6);
    expect(rebonds.join(" ")).toContain("Accepter le lot prioritaire");
    expect(rebonds.join(" ")).toContain("rematching + sourcing élargi");
    expect(rebonds.join(" ")).toContain("aperçu exact et valider l'envoi");
    expect(rebonds.join(" ")).toContain("candidat suivant");
    expect(rebonds.join(" ")).toContain("accepter par lot");
    expect(rebonds.join(" ")).toContain("prospection");
    expect(stagnationTotal(counts)).toBe(152);
    expect(stagnationMessage(counts)).toContain("Rien ne stagne : 152 attente(s) relancée(s).");
  });

  it("titre dédupliqué par jour", () => {
    expect(stagnationDedupeTitle("2027-01-02")).toBe("Anti-stagnation Ines — 2027-01-02");
  });
});
