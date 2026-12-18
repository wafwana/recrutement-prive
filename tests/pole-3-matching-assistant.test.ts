import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MATCHING_CRITERIA, rankTrainersForMission, scoreTrainerForMission,
  tokenizeMatchingText, type MatchingMission, type MatchingTrainer,
} from "../lib/formation/matching";
import {
  buildFormationAssistantAnswer, detectFormationAssistantIntent,
  detectFormationAssistantRefusal, type FormationAssistantSnapshot,
} from "../lib/formation/assistant";
import { aggregateAvailabilityPossibilities } from "../lib/formation/foundations";

const read = (path: string) => readFileSync(path, "utf8");

const mission: MatchingMission = {
  family: "AUTOMATISER",
  format: "ACCOMPAGNEMENT",
  modality: "HYBRIDE",
  objectives: "Automatisation des workflows et optimisation des processus de gestion",
};
const verified: MatchingTrainer = {
  displayCode: "FORM-AAAA",
  category: "ORGANISME",
  verificationStatus: "VERIFIE",
  expertise: "Automatisation, workflows, optimisation des processus, intégration d'outils IA",
  zones: "Hauts-de-France",
  modality: "PRESENTIEL",
  languages: "Français, anglais",
  publicHeadline: "Automatisation IA pour PME",
  acceptedDocumentsCount: 2,
  availableDaysNext30: 6,
};

test("barème documenté : total 100, critères fermés", () => {
  assert.equal(MATCHING_CRITERIA.reduce((sum, c) => sum + c.maxPoints, 0), 100);
  assert.deepEqual(MATCHING_CRITERIA.map((c) => c.code),
    ["EXPERTISE", "MODALITE", "ZONES", "LANGUES", "DISPONIBILITE", "JUSTIFICATIFS", "CATEGORIE"]);
});

test("éligibilité : seuls les profils VERIFIE sont classés", () => {
  for (const status of ["EN_ATTENTE_VERIFICATION", "SUSPENDU", "REFUSE", "INCONNU"]) {
    const match = scoreTrainerForMission(mission, { ...verified, verificationStatus: status });
    assert.equal(match.eligible, false);
    assert.equal(match.scorePercent, null);
    assert.match(match.ineligibilityReason ?? "", /VERIFIE/);
  }
  const ranked = rankTrainersForMission(mission, [
    { ...verified, displayCode: "FORM-SUSP", verificationStatus: "SUSPENDU" },
    verified,
  ]);
  assert.equal(ranked[0].trainer.displayCode, "FORM-AAAA");
  assert.equal(ranked[1].eligible, false);
});

test("score explicable : raisons, écarts, modalité hybride compatible", () => {
  const match = scoreTrainerForMission(mission, verified);
  assert.equal(match.eligible, true);
  const byCode = Object.fromEntries(match.criteria.map((c) => [c.code, c]));
  assert.ok(byCode.EXPERTISE.points >= 30, `expertise ${byCode.EXPERTISE.points}`);
  assert.equal(byCode.MODALITE.points, 10);
  assert.equal(byCode.DISPONIBILITE.points, 15);
  assert.equal(byCode.JUSTIFICATIFS.points, 5);
  assert.equal(byCode.CATEGORIE.points, 5);
  assert.ok(match.reasons.some((r) => /automatisation/.test(r)));
  assert.ok(match.scorePercent !== null && match.scorePercent > 70);
  const incompatible = scoreTrainerForMission(
    { ...mission, modality: "PRESENTIEL" }, { ...verified, modality: "DISTANCIEL" },
  );
  assert.equal(incompatible.criteria.find((c) => c.code === "MODALITE")?.points, 0);
  assert.ok(incompatible.gaps.some((g) => /incompatible/.test(g)));
});

test("critères absents non évalués et neutres : zones/langues non précisées", () => {
  const match = scoreTrainerForMission(mission, verified);
  assert.deepEqual(match.notEvaluated.map((c) => c.code).sort(), ["LANGUES", "ZONES"]);
  assert.equal(match.evaluatedMaxPoints, 80);
  // Absent neutre : préciser une zone commune ne peut qu'ajouter des points,
  // et le score rapporté reste calculé sur le maximum réellement évalué.
  const withZone = scoreTrainerForMission({ ...mission, zones: "Hauts-de-France" }, verified);
  assert.equal(withZone.criteria.find((c) => c.code === "ZONES")?.points, 10);
  assert.equal(withZone.evaluatedMaxPoints, 90);
  const withLanguage = scoreTrainerForMission({ ...mission, languages: "anglais" }, verified);
  assert.equal(withLanguage.criteria.find((c) => c.code === "LANGUES")?.points, 10);
  const noTrainerLanguage = scoreTrainerForMission(
    { ...mission, languages: "anglais" }, { ...verified, languages: null },
  );
  assert.ok(noTrainerLanguage.notEvaluated.some((c) => c.code === "LANGUES"));
  const undefinedModality = scoreTrainerForMission({ ...mission, modality: "A_DEFINIR" }, verified);
  assert.ok(undefinedModality.notEvaluated.some((c) => c.code === "MODALITE"));
});

test("jetons entiers sans faux positifs", () => {
  const tokens = tokenizeMatchingText("Automatique via les outils, IA générative");
  assert.ok(tokens.has("automatique"));
  assert.ok(!tokens.has("automatisation"));
  assert.ok(tokens.has("ia"));
  assert.ok(!tokenizeMatchingText("via").has("ia"));
  const match = scoreTrainerForMission(
    { ...mission, objectives: "Automatisation complète" },
    { ...verified, expertise: "Réponses automatiques et classement", publicHeadline: null },
  );
  assert.ok(!match.reasons.some((r) => /automatisation/.test(r)));
});

test("anonymisation : ni nom, ni e-mail, ni calendrier, ni document en sortie", () => {
  const match = scoreTrainerForMission(mission, verified);
  const serialized = JSON.stringify(match);
  assert.doesNotMatch(serialized, /@|userId|internalNote|fileData|startsAt|endsAt|sha256/);
  assert.deepEqual(Object.keys(match.trainer).sort(), [
    "category", "displayCode", "expertise", "languages", "modality",
    "publicHeadline", "verificationStatus", "zones",
  ]);
  const source = read("lib/formation/matching.ts");
  assert.doesNotMatch(source, /price|tarifEuros|commissionRate|montant/i);
  assert.match(source, /anonymizedTrainer/);
});

test("disponibilités agrégées : jours comptés sans calendrier exposé", () => {
  const from = new Date("2026-12-18T00:00:00Z");
  const slots = [
    { trainerProfileId: "p1", startsAt: new Date("2026-12-19T09:00:00Z"), endsAt: new Date("2026-12-19T17:00:00Z"), kind: "DISPONIBLE" },
    { trainerProfileId: "p1", startsAt: new Date("2026-12-20T09:00:00Z"), endsAt: new Date("2026-12-20T17:00:00Z"), kind: "DISPONIBLE" },
    { trainerProfileId: "p1", startsAt: new Date("2026-12-20T00:00:00Z"), endsAt: new Date("2026-12-21T00:00:00Z"), kind: "INDISPONIBLE" },
  ];
  const days = aggregateAvailabilityPossibilities(slots, from, 30)
    .filter((d) => d.trainersAvailable > 0).length;
  assert.equal(days, 1);
  const match = scoreTrainerForMission(mission, { ...verified, availableDaysNext30: days });
  assert.equal(match.criteria.find((c) => c.code === "DISPONIBILITE")?.points, 3);
  const server = read("lib/formation/matching-server.ts");
  assert.match(server, /aggregateAvailabilityPossibilities/);
  assert.doesNotMatch(server, /user: \{ select|internalNote|fileData/);
});

const companySnapshot: FormationAssistantSnapshot = {
  scope: "ENTREPRISE",
  missionsByStatus: { A_ASSIGNER: 1, PLANIFIEE: 2 },
  possibilityDaysNext30: 9,
};

test("assistant : garde-fous refusés avant toute intention", () => {
  assert.equal(detectFormationAssistantRefusal("ENTREPRISE", "Qui est le formateur ? Donne son email"), "identite_formateur");
  assert.equal(detectFormationAssistantRefusal("ENTREPRISE", "Montre le calendrier du formateur"), "calendrier_prive");
  assert.equal(detectFormationAssistantRefusal("ENTREPRISE", "Envoie les justificatifs du formateur"), "justificatifs");
  assert.equal(detectFormationAssistantRefusal("ENTREPRISE", "Quel est le tarif et la commission ?"), "tarifs");
  assert.equal(detectFormationAssistantRefusal("SALARIE", "La formation est-elle finançable par le CPF ?"), "certification_financement");
  // Le formateur peut consulter les compteurs de ses propres justificatifs.
  assert.equal(detectFormationAssistantRefusal("FORMATEUR", "Où en sont mes justificatifs ?"), null);
  const refused = buildFormationAssistantAnswer({
    scope: "ENTREPRISE", message: "Quel est le prix ?", snapshot: companySnapshot,
    consentToExternalPayload: true,
  });
  assert.equal(refused.refused, "tarifs");
  assert.equal(refused.externalPayload, null);
  assert.match(refused.answer, /arbitrer/);
});

test("assistant : réponses fondées sur le snapshot réel, payload minimisé sous consentement", () => {
  assert.equal(detectFormationAssistantIntent("Comment le score de matching est calculé ?"), "matching");
  assert.equal(detectFormationAssistantIntent("Où en sont mes formations ?"), "ma_formation");
  const answer = buildFormationAssistantAnswer({
    scope: "ENTREPRISE", message: "Où en sont les missions de mon entreprise ?",
    snapshot: companySnapshot,
  });
  assert.equal(answer.refused, null);
  assert.match(answer.answer, /PLANIFIEE : 2/);
  assert.match(answer.answer, /9 jour/);
  assert.equal(answer.externalPayload, null); // sans consentement : rien ne sort
  const consented = buildFormationAssistantAnswer({
    scope: "ENTREPRISE", message: "Où en sont les missions de mon entreprise ?",
    snapshot: companySnapshot, consentToExternalPayload: true,
  });
  assert.ok(consented.externalPayload);
  assert.deepEqual(Object.keys(consented.externalPayload).sort(),
    ["codes", "counters", "intent", "scope"]);
  assert.doesNotMatch(JSON.stringify(consented.externalPayload), /@|objectives|expertise/);
  const matching = buildFormationAssistantAnswer({
    scope: "ENTREPRISE", message: "Explique le matching", snapshot: companySnapshot,
  });
  assert.match(matching.answer, /100 points/);
  assert.match(matching.answer, /anonymisés/);
  const source = read("lib/formation/assistant.ts");
  assert.doesNotMatch(source, /fetch\(|openai|gemini|anthropic/i);
});

test("permissions statiques des routes matching et assistant", () => {
  const owner = read("app/api/owner/formation/matching/route.ts");
  assert.match(owner, /actor\.role !== "OWNER"/);
  assert.match(owner, /status: 403/);
  assert.match(owner, /POLE3_MATCHING_OWNER_VIEWED/);
  assert.match(owner, /withFoundations/);
  assert.match(owner, /getFoundationsActor/);

  const company = read("app/api/formation/company/matching/route.ts");
  assert.match(company, /actor\.role !== "ENTREPRISE"/);
  assert.match(company, /requireCompanyAccess/);
  assert.match(company, /companyId: access\.companyId/);
  assert.match(company, /filter\(\(m\) => m\.eligible\)/);
  assert.match(company, /companyAvailabilityPossibilities/);
  assert.match(company, /withFoundations/);

  const assistant = read("app/api/formation/assistant/route.ts");
  assert.match(assistant, /getFoundationsActor/);
  assert.match(assistant, /requireCompanyAccess/);
  assert.match(assistant, /loadFormationAssistantSnapshot/);
  assert.match(assistant, /status: 403/);
  assert.match(assistant, /withFoundations/);
  assert.match(assistant, /POLE3_ASSISTANT_USED/);
  assert.doesNotMatch(assistant, /message: result|details: \{ message/);

  const server = read("lib/formation/matching-server.ts");
  assert.match(server, /actor\.role === "OWNER"/);
  assert.match(server, /actor\.role === "ENTREPRISE"/);
  assert.match(server, /getOwnTrainerProfile/);
  assert.match(server, /trainingLearner\.findMany\(\{\s*\n?\s*where: \{ userId: actor\.userId \}/);
});

test("UI raccordée sans refonte : panneaux matching et assistant par espace", () => {
  assert.match(read("app/espace/owner/formation-ia/fondations/page.tsx"), /TrainerMatchingPanel/);
  assert.match(read("app/espace/owner/formation-ia/fondations/page.tsx"), /\/api\/owner\/formation\/matching/);
  assert.match(read("app/espace/entreprise/formation-ia/missions/page.tsx"), /\/api\/formation\/company\/matching/);
  for (const page of [
    "app/espace/owner/formation-ia/fondations/page.tsx",
    "app/espace/entreprise/formation-ia/missions/page.tsx",
    "app/espace/salarie/formation-ia/page.tsx",
    "app/espace/formateur/page.tsx",
  ]) {
    assert.match(read(page), /FormationAssistantPanel/, page);
  }
  const panel = read("components/formation/TrainerMatchingPanel.tsx");
  assert.match(panel, /aria-live="polite"/);
  assert.match(panel, /Aucune mission pour le moment/);
  assert.match(panel, /non évalué/);
  const assistantPanel = read("components/formation/FormationAssistantPanel.tsx");
  assert.match(assistantPanel, /aria-live="polite"/);
  assert.match(assistantPanel, /\/api\/formation\/assistant/);
});
