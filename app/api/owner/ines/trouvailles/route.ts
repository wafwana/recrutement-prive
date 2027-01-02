import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/security/rate-limit";
import { isInesAvailableForRole } from "@/lib/ai/ines-owner";
import {
  buildTrouvailleJournal,
  dossierHrefFor,
  parseTrouvailleDecisionInput,
  PENDING_OFFER_STATUSES,
  QUALIFYING_OFFER_STATUSES,
  PENDING_PROFILE_STATUSES,
  type TrouvailleDecisionInput,
} from "@/lib/owner/ines-trouvailles";
// Réutilisation directe du processus existant : accepter une offre trouvée
// par Ines crée le dossier (entreprise suspendue + offre brouillon interne)
// exactement comme le bouton d'intégration du vivier, rien n'est recréé.
import { POST as integrateExternalOffer } from "@/app/api/owner/offres-vivier/[id]/integrate/route";
import { createOwnerAlert } from "@/lib/owner/alertes-ines";

// Ines trouvailles : OWNER seul, revérifié en base, fail-closed.
// Aucun contact automatique, aucune identité exposée, refus motivé journalisé.
async function requireOwner() {
  const session = getActiveSessionContext() || (await auth());
  const actorId = typeof session?.user?.id === "string" ? session.user.id : "";
  if (!actorId || !isInesAvailableForRole(session?.user?.role)) return null;
  const user = await prisma.user.findUnique({ where: { id: actorId }, select: { role: true } });
  if (!user || !isInesAvailableForRole(user.role)) return null;
  return actorId;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

async function journal(actorId: string, input: TrouvailleDecisionInput, extra: Record<string, unknown> = {}) {
  await prisma.auditLog.create({
    data: { actorUserId: actorId, actorRole: "OWNER", ...buildTrouvailleJournal(input, extra) },
  });
  // Alerte Ines : l'évolution (dossier créé / refus) reste visible dans le
  // centre d'alertes OWNER, sans jamais bloquer la décision.
  const offer = input.kind === "OFFER"
    ? await prisma.externalJobOpportunity.findUnique({ where: { id: input.id }, select: { title: true, companyName: true } }).catch(() => null)
    : null;
  const offerLabel = offer ? `${offer.title} — ${offer.companyName || "entreprise à vérifier"}` : null;
  await createOwnerAlert(
    input.decision === "ACCEPT" ? "DOSSIER" : "EVOLUTION",
    input.decision === "ACCEPT"
      ? `Dossier créé : ${offerLabel || `trouvaille ${input.kind === "OFFER" ? "offre" : "profil"}`}`
      : `Trouvaille refusée : ${offerLabel || input.kind}`,
    input.decision === "ACCEPT"
      ? "Étape actuelle : dossier créé, processus lancé. Prochaine action : « Voir les propositions » pour accepter ou refuser chaque proposition candidat, ou « Suivre le dossier ». Aucun contact automatique."
      : "Refus motivé journalisé, aucun contact pris.",
    input.id,
  ).catch(() => undefined);
}

export async function POST(request: Request) {
  const actorId = await requireOwner();
  if (!actorId) {
    return NextResponse.json({ error: "Ines est réservée au compte OWNER." }, { status: 403 });
  }
  const limit = rateLimit(`ines-trouvailles:${actorId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Limite temporaire atteinte." }, { status: 429 });
  }
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  const input = parseTrouvailleDecisionInput(body);
  if (!input) {
    return NextResponse.json(
      { error: "Décision invalide : pour refuser, indiquez un motif (3 à 500 caractères)." },
      { status: 400 },
    );
  }

  if (input.kind === "OFFER" && input.decision === "ACCEPT") {
    // Dossier créé directement + processus lancé par le flux existant
    // (qualification vérifiée, entreprise suspendue, offre DRAFT, idempotent).
    const response = await integrateExternalOffer(request, { params: Promise.resolve({ id: input.id }) });
    const payload = (await response.clone().json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) return response;
    const job = asRecord(payload.job);
    await journal(actorId, input, {
      jobId: typeof job.id === "string" ? job.id : null,
      alreadyIntegrated: payload.alreadyIntegrated === true,
      processStarted: "DOSSIER_OFFRE_BROUILLON_INTERNE",
    });
    return NextResponse.json(
      {
        ok: true,
        decision: "ACCEPT",
        dossierHref: dossierHrefFor(input),
        message:
          (payload.rematching as { propositionsPreparees?: number } | null)?.propositionsPreparees
            ? `Trouvaille acceptée : dossier créé, rematching lancé, ${(payload.rematching as { propositionsPreparees: number }).propositionsPreparees} proposition(s) anonymisée(s) préparée(s) dans le dossier à valider avant envoi.`
            : payload.metierAPreciser === true
            ? "Trouvaille acceptée : dossier créé directement, métier à préciser et à compléter dans le dossier. Le processus est lancé ; le dossier est dans « Dossiers en cours »."
            : "Trouvaille acceptée : dossier créé directement (entreprise en attente de vérification, offre en brouillon interne, aucune publication, aucun contact automatique). Le processus est lancé ; le dossier est dans « Dossiers en cours ».",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (input.kind === "OFFER" && input.decision === "REFUSE") {
    const offer = await prisma.externalJobOpportunity.findUnique({
      where: { id: input.id },
      select: { id: true, status: true, rawData: true, updatedAt: true },
    });
    if (!offer) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 });
    const decided = await prisma.externalJobOpportunity.updateMany({
      where: { id: input.id, status: { in: [...PENDING_OFFER_STATUSES, ...QUALIFYING_OFFER_STATUSES] }, updatedAt: offer.updatedAt },
      data: {
        status: "REJECTED",
        rawData: {
          ...asRecord(offer.rawData),
          inesDecision: {
            decision: "REFUSE",
            reason: input.reason,
            decidedByUserId: actorId,
            decidedAt: new Date().toISOString(),
          },
        },
      },
    });
    if (decided.count !== 1) {
      return NextResponse.json({ error: "Cette trouvaille a déjà été décidée ou n'est plus en attente." }, { status: 409 });
    }
    await journal(actorId, input);
    return NextResponse.json(
      { ok: true, decision: "REFUSE", message: "Trouvaille refusée, motif journalisé. Aucun contact n'a été pris." },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // PROFILE : accepter valide le profil dans le vivier (dossier profil créé,
  // matching/propositions anonymisées existants ensuite) sans jamais le
  // contacter ; refuser le classe REJECTED avec motif journalisé.
  const profile = await prisma.sourcedCandidate.findUnique({
    where: { id: input.id },
    select: { id: true, status: true, source: true, consentStatus: true, notes: true, updatedAt: true },
  });
  if (!profile) return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
  // Même garde que les pages sourcing : un CV déposé sans consentement
  // autorisé n'entre jamais dans la file de décision.
  if (profile.source === "PLATFORM_CV_INTAKE" && profile.consentStatus !== "AUTHORIZED") {
    return NextResponse.json({ error: "Profil sans consentement autorisé : décision impossible." }, { status: 409 });
  }
  const decided = await prisma.sourcedCandidate.updateMany({
    where: {
      id: input.id,
      status: { in: [...PENDING_PROFILE_STATUSES] },
      updatedAt: profile.updatedAt,
    },
    data:
      input.decision === "ACCEPT"
        ? { status: "VALIDATED" }
        : {
            status: "REJECTED",
            notes: [profile.notes, `[Refus OWNER ${new Date().toISOString().slice(0, 10)}] ${input.reason}`]
              .filter(Boolean)
              .join("\n")
              .slice(0, 2000),
          },
  });
  if (decided.count !== 1) {
    return NextResponse.json({ error: "Cette trouvaille a déjà été décidée ou n'est plus en attente." }, { status: 409 });
  }
  await journal(actorId, input, {
    processStarted: input.decision === "ACCEPT" ? "DOSSIER_PROFIL_VALIDE_MATCHING_ANONYMISE" : null,
    consentStatus: profile.consentStatus,
  });
  return NextResponse.json(
    {
      ok: true,
      decision: input.decision,
      dossierHref: input.decision === "ACCEPT" ? dossierHrefFor(input) : undefined,
      message:
        input.decision === "ACCEPT"
          ? "Trouvaille acceptée : dossier profil créé et validé dans le vivier, processus lancé (matching et propositions anonymisées existants). Aucun contact automatique ; le dossier est dans « Dossiers en cours »."
          : "Trouvaille refusée, motif journalisé. Aucun contact n'a été pris.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
