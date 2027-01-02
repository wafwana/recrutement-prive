import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SEUIL_ATTENTE_MS,
  SEUIL_SANS_REPONSE_MS,
  stagnationDedupeTitle,
  stagnationMessage,
  stagnationTotal,
  type StagnationCounts,
} from "@/lib/owner/anti-stagnation";

// Anti-stagnation horaire : la plateforme et Ines rebondissent avec tout,
// sans exception. Compte les attentes réelles (offres, dossiers,
// propositions, profils, entreprises), alerte OWNER dédupliquée par jour
// avec le rebond rentable et le geste exact. Aucun envoi automatique :
// toute proposition part seulement après aperçu validé par l'OWNER.
export async function GET(request: Request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = new Date();
  const seuilAttente = new Date(now.getTime() - SEUIL_ATTENTE_MS);
  const seuilSansReponse = new Date(now.getTime() - SEUIL_SANS_REPONSE_MS);
  const counts: StagnationCounts = {
    offresEnAttente: 0,
    dossiersSansProposition: 0,
    propositionsPretesNonEnvoyees: 0,
    propositionsSansReponse: 0,
    profilsEnAttente: 0,
    entreprisesSansProspection: 0,
  };
  const unavailable: string[] = [];
  const run = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (error) {
      unavailable.push(label);
      console.warn(JSON.stringify({ event: "cron.anti-stagnation.part.failed", part: label, error: error instanceof Error ? error.name : "UnknownError" }));
    }
  };
  await run("offres", async () => {
    counts.offresEnAttente = await prisma.externalJobOpportunity.count({
      where: { status: { in: ["DETECTED", "REVIEWING", "MATCHED", "QUALIFIED"] }, updatedAt: { lt: seuilAttente } },
    });
    counts.dossiersSansProposition = await prisma.externalJobOpportunity.count({
      where: { status: "INTEGRATED_DRAFT", updatedAt: { lt: seuilAttente } },
    });
  });
  await run("propositions", async () => {
    counts.propositionsPretesNonEnvoyees = await prisma.enterpriseSourcedOffer.count({
      where: { outreachStatus: { in: ["PREPARED", "READY", "READY_TO_SEND"] } },
    });
    counts.propositionsSansReponse = await prisma.enterpriseSourcedOffer.count({
      where: { outreachStatus: "SENT", outreachSentAt: { lt: seuilSansReponse } },
    });
    counts.entreprisesSansProspection = await prisma.enterpriseSourcedOffer.count({
      where: { outreachStatus: "NOT_PREPARED", updatedAt: { lt: seuilAttente } },
    });
  });
  await run("profils", async () => {
    counts.profilsEnAttente = await prisma.sourcedCandidate.count({
      where: { status: { in: ["DETECTED", "REVIEWING", "MATCHED"] }, updatedAt: { lt: seuilAttente } },
    });
  });
  const total = stagnationTotal(counts);
  let notified = false;
  if (total > 0) {
    const title = stagnationDedupeTitle(now.toISOString().slice(0, 10));
    const existing = await prisma.ownerNotification.findFirst({ where: { title }, select: { id: true } });
    if (!existing) {
      await prisma.ownerNotification.create({
        data: { title, message: stagnationMessage(counts), senderRole: "SYSTEM" },
      });
      notified = true;
    }
  }
  console.log(JSON.stringify({ event: "cron.anti-stagnation", ...counts, total, notified, unavailable, durationMs: Date.now() - startedAt }));
  return NextResponse.json({ ok: true, counts, total, notified, unavailable });
}
