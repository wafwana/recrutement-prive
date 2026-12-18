import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TRAINING_FAMILIES, TRAINER_CATEGORIES, canTransitionTraining,
  parseCompanyTrainingInput, parseTrainerApplicationInput,
} from "../lib/formation/training";

test("catalogue cadrage : 5 familles, 4 catégories formateurs", () => {
  assert.equal(TRAINING_FAMILIES.length, 5);
  assert.equal(TRAINER_CATEGORIES.length, 4);
});
test("demande entreprise valide acceptée, codes fermés", () => {
  const ok = parseCompanyTrainingInput({ family: "IA_METIER", format: "PARCOURS_METIER", modality: "HYBRIDE",
    level: "MIXTE", headcount: 12, services: "RH, commerce", objectives: "Automatiser la synthèse des comptes rendus." });
  assert.ok(ok); assert.equal(ok.headcount, 12);
  assert.equal(parseCompanyTrainingInput({ family: "INVENTEE", format: "PONCTUELLE", modality: "DISTANCIEL",
    level: "DEBUTANT", headcount: 3, services: "RH", objectives: "Objectif suffisamment long." }), null);
  assert.equal(parseCompanyTrainingInput({ family: "DECOUVRIR_IA", format: "PONCTUELLE", modality: "DISTANCIEL",
    level: "DEBUTANT", headcount: 0, services: "RH", objectives: "Objectif suffisamment long." }), null);
});
test("candidature formateur valide, catégorie fermée", () => {
  assert.ok(parseTrainerApplicationInput({ category: "INDEPENDANT", modality: "HYBRIDE",
    presentation: "Dix ans de formation professionnelle en entreprise.", expertise: "IA générative, bureautique", zones: "Hauts-de-France" }));
  assert.equal(parseTrainerApplicationInput({ category: "AUTRE", modality: "HYBRIDE",
    presentation: "Dix ans de formation professionnelle en entreprise.", expertise: "IA", zones: "France" }), null);
});
test("transitions fermées demande et formateur", () => {
  assert.ok(canTransitionTraining("NOUVELLE", "DIAGNOSTIC"));
  assert.ok(!canTransitionTraining("NOUVELLE", "EN_COURS"));
  assert.ok(!canTransitionTraining("CLOTUREE", "NOUVELLE"));
  assert.ok(canTransitionTraining("EN_ATTENTE_VERIFICATION", "VALIDEE"));
  assert.ok(!canTransitionTraining("VALIDEE", "EN_ATTENTE_VERIFICATION"));
});
test("cockpit OWNER réservé, aucune promesse de certification publique", () => {
  const ownerApi = readFileSync("app/api/owner/formation/requests/route.ts", "utf8");
  assert.match(ownerApi, /role !== "OWNER"/);
  const publicPage = readFileSync("app/formation-ia/page.tsx", "utf8");
  assert.match(publicPage, /Aucune certification officielle/);
  assert.doesNotMatch(publicPage, /\d+\s*€|CPF|Qualiopi/);
});
