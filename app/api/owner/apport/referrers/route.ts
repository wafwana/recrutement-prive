import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";
import { apportContent, notifyUserAsync } from "@/lib/notifications/service";

// Validation, suspension et arbitrage des apporteurs externes : OWNER seul.
// Aucun ADMIN ne valide, ne suspend ni ne modifie un profil apporteur.

const TRANSITIONS: Record<string, string[]> = {
  EN_ATTENTE_VALIDATION: ["VALIDE", "REFUSE"],
  VALIDE: ["SUSPENDU"],
  SUSPENDU: ["VALIDE", "REFUSE"],
  REFUSE: [],
};

export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const id = typeof body?.id === "string" ? body.id : "";
    const profile = await prisma.referrerProfile.findUnique({ where: { id } });
    if (!profile) return NextResponse.json({ error: "Profil apporteur introuvable." }, { status: 404 });
    const to = typeof body?.to === "string" ? body.to : "";
    if (!TRANSITIONS[profile.status]?.includes(to)) {
      return NextResponse.json({ error: `Transition interdite : ${profile.status} → ${to || "?"}.` }, { status: 409 });
    }
    const updated = await prisma.referrerProfile.update({
      where: { id },
      data: {
        status: to,
        validatedByUserId: to === "VALIDE" ? actor.userId : profile.validatedByUserId,
        validatedAt: to === "VALIDE" ? new Date() : profile.validatedAt,
        decisionNote: typeof body?.decisionNote === "string"
          ? body.decisionNote.trim().slice(0, 2000) || null : profile.decisionNote,
      },
      select: { id: true, displayCode: true, status: true, validatedAt: true },
    });
    await auditPole4(actor, "POLE4_REFERRER_STATUS", "ReferrerProfile", id,
      { from: profile.status, to });
    notifyUserAsync(profile.userId, "apport", apportContent(`profil apporteur : ${to.toLowerCase().replaceAll("_", " ")}`), { dedupeKey: `pole4:referrer:${id}:${to}` });
    return NextResponse.json({ available: true, profile: updated });
  });
}
