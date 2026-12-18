import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { commercialAssistantAnswer } from "@/lib/apport-affaires/crm";
import { getPole4Actor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";

// Assistant commercial local apporteur : seuls ses propres compteurs,
// aucun accès aux affaires OWNER ni aux autres apporteurs.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const limited = pole4RateGuard(actor, "assistant"); if (limited) return limited;
    const profile = await prisma.referrerProfile.findUnique({
      where: { userId: actor.userId }, select: { id: true, status: true },
    });
    if (!profile) return NextResponse.json({ error: "Profil apporteur requis." }, { status: 403 });
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
    if (!message) return NextResponse.json({ error: "Message requis." }, { status: 400 });
    const [opportunities, commissionsToValidate] = await Promise.all([
      prisma.businessOpportunity.findMany({
        where: { referrerProfileId: profile.id }, take: 200,
        select: { status: true, country: true },
      }),
      prisma.businessCommission.count({
        where: { referrerProfileId: profile.id, status: "A_VALIDER" },
      }),
    ]);
    const answer = commercialAssistantAnswer(message, {
      opportunities: opportunities.length, overdue: 0,
      negotiations: opportunities.filter((o) => o.status === "NEGOCIATION").length,
      commissionsToValidate, matches: 0,
      countries: new Set(opportunities.map((o) => o.country).filter(Boolean)).size,
    }, "APPORTEUR");
    return NextResponse.json({ available: true, ...answer });
  });
}
