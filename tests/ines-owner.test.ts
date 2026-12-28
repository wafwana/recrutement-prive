import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildInesAnswer,
  buildInesDecisionJournal,
  buildInesProposals,
  isInesAvailableForRole,
  parseInesDecisionInput,
  type InesPoleSnapshot,
} from "../lib/ai/ines-owner";

const snapshot: InesPoleSnapshot = {
  pole1: { candidates: 12, companies: 3, openJobs: 2, applications: 7, cvIntakesPending: 4 },
  pole2: { prospects: 5, projects: 1, proposals: 2 },
  pole3: { requests: 3 },
  pole4: { opportunities: 6 },
  unreadNotifications: 1,
};

test("Ines uniquement pour OWNER, autres rôles refusés", () => {
  assert.equal(isInesAvailableForRole("OWNER"), true);
  for (const role of ["ADMIN", "CONSULTANT", "ENTREPRISE", "CANDIDAT", null, undefined, ""]) {
    assert.equal(isInesAvailableForRole(role), false);
  }
});

test("réponse fondée sur les compteurs réels des 4 pôles, rien inventé", () => {
  const { answer } = buildInesAnswer("état général", snapshot);
  assert.match(answer, /12 candidats/);
  assert.match(answer, /5 prospects/);
  assert.match(answer, /3 demandes/);
  assert.match(answer, /6 opportunités/);
  const pole4 = buildInesAnswer("pôle 4", snapshot).answer;
  assert.match(pole4, /Pôle 4/);
  assert.doesNotMatch(pole4, /Pôle 1 recrutement/);
});

test("propositions préparées, validation OWNER toujours requise", () => {
  const proposals = buildInesProposals(snapshot);
  assert.ok(proposals.length >= 4);
  assert.ok(proposals.every((p) => p.requiresOwnerValidation === true));
  assert.ok(proposals.every((p) => p.href.startsWith("/espace/owner")));
  const empty = buildInesProposals({
    pole1: { candidates: 0, companies: 0, openJobs: 0, applications: 0, cvIntakesPending: 0 },
    pole2: { prospects: 0, projects: 0, proposals: 0 },
    pole3: { requests: 0 },
    pole4: { opportunities: 0 },
    unreadNotifications: 0,
  });
  assert.equal(empty.length, 0);
});

test("journal de décision sans exécution par l'assistante", () => {
  const journal = buildInesDecisionJournal("p4-opportunities", "VALIDATED");
  assert.equal(journal.action, "INES_PROPOSAL_VALIDATED");
  assert.equal(journal.details.executedByAssistant, false);
  assert.deepEqual(parseInesDecisionInput({ proposalId: "x", decision: "REJECTED" }), {
    proposalId: "x",
    decision: "REJECTED",
  });
  assert.equal(parseInesDecisionInput({ proposalId: "x", decision: "EXECUTE" }), null);
  assert.equal(parseInesDecisionInput({ decision: "VALIDATED" }), null);
});

test("API Ines : OWNER revérifié en base, local, aucun fournisseur IA", () => {
  const route = readFileSync("app/api/owner/ines/route.ts", "utf8");
  assert.match(route, /isInesAvailableForRole\(user\.role\)/);
  assert.match(route, /status: 403/);
  assert.match(route, /auditLog\.create/);
  assert.match(route, /providerDataSent: false/);
  assert.doesNotMatch(route, /callGemini|callOpenAI|GEMINI_API_KEY|OPENAI_API_KEY/);
});

test("layout : Ines pour OWNER, générique cloisonné pour les autres", () => {
  const layout = readFileSync("app/espace/layout.tsx", "utf8");
  assert.match(layout, /role === "OWNER" \? <InesAssistant \/>/);
  assert.match(layout, /<WorkspaceAssistant role=\{assistantRole\} \/>/);
});

test("Ines concrète : CV en attente nommés avec bouton direct, quels que soient les mots", () => {
  const snap = { ...snapshot, pendingDocuments: [{ id: "doc1", candidateId: "cand1", candidateName: "Victoria Lohay", docType: "CV", fileName: "cv.pdf", receivedAt: "26/12/2026" }] };
  for (const q of ["les cv en attente de validation", "je veux vérifier les candidats à valider", "amène-moi aux documents à accepter"]) {
    const { answer, proposals } = buildInesAnswer(q, snap);
    assert.match(answer, /Victoria Lohay/);
    assert.equal(proposals[0].href, "/espace/owner/cv-en-attente#doc-doc1");
  }
  const page = readFileSync("app/espace/owner/cv-en-attente/page.tsx", "utf8");
  assert.match(page, /ouvrir la fiche complète/);
  assert.match(page, /Aperçu/);
  assert.match(page, /Télécharger/);
  const handler = readFileSync("app/api/candidats/documents/[documentId]/handler.ts", "utf8");
  assert.match(handler, /quarantined && userRole !== "OWNER"/);
  assert.match(handler, /QUARANTINED_DOCUMENT_OWNER_VIEW/);
});
