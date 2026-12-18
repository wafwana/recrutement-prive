import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseReferrerProfileInput } from "@/lib/apport-affaires/business";
import {
  auditPole4, getPole4Actor, newReferrerCode, notifyOwnerPole4, withPole4,
  pole4RateGuard, readPole4Json,
} from "@/lib/apport-affaires/server";

// Profil complémentaire apporteur rattaché au compte existant : aucun nouveau
// rôle. OWNER/ADMIN n'ont pas de profil apporteur. L'activation (VALIDE) est
// une décision OWNER ; sans validation, aucune déclaration n'est possible.

const profileSelect = {
  id: true, displayCode: true, status: true, activity: true, presentation: true,
  sectors: true, zones: true, validatedAt: true, createdAt: true, updatedAt: true,
} as const;

export async function GET() {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await prisma.referrerProfile.findUnique({
      where: { userId: actor.userId }, select: profileSelect,
    });
    return NextResponse.json({ available: true, profile });
  });
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN n'ont pas de profil apporteur." }, { status: 403 });
    }
    const existing = await prisma.referrerProfile.findUnique({ where: { userId: actor.userId } });
    if (existing) return NextResponse.json({ error: "Un profil apporteur existe déjà pour ce compte." }, { status: 409 });
    const input = parseReferrerProfileInput(await readPole4Json(request));
    if (!input) return NextResponse.json({ error: "Profil apporteur incomplet ou invalide." }, { status: 400 });
    const profile = await prisma.referrerProfile.create({
      data: {
        userId: actor.userId, displayCode: newReferrerCode(), status: "EN_ATTENTE_VALIDATION",
        activity: input.activity, presentation: input.presentation,
        sectors: input.sectors, zones: input.zones,
      },
      select: profileSelect,
    });
    await auditPole4(actor, "POLE4_REFERRER_PROFILE_REQUESTED", "ReferrerProfile", profile.id, {});
    await notifyOwnerPole4(
      "Pôle 4 — demande de profil apporteur",
      `Profil ${profile.displayCode} en attente de validation dans le cockpit Pôle 4.`,
      actor.role,
    );
    return NextResponse.json({ available: true, profile }, { status: 201 });
  });
}

export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN n'ont pas de profil apporteur." }, { status: 403 });
    }
    const existing = await prisma.referrerProfile.findUnique({ where: { userId: actor.userId } });
    if (!existing) return NextResponse.json({ error: "Aucun profil apporteur pour ce compte." }, { status: 404 });
    if (existing.status === "REFUSE" || existing.status === "SUSPENDU") {
      return NextResponse.json({ error: "Profil suspendu ou refusé : contactez le cabinet." }, { status: 403 });
    }
    const input = parseReferrerProfileInput(await readPole4Json(request));
    if (!input) return NextResponse.json({ error: "Profil apporteur incomplet ou invalide." }, { status: 400 });
    const profile = await prisma.referrerProfile.update({
      where: { id: existing.id },
      data: { activity: input.activity, presentation: input.presentation, sectors: input.sectors, zones: input.zones },
      select: profileSelect,
    });
    await auditPole4(actor, "POLE4_REFERRER_PROFILE_UPDATED", "ReferrerProfile", profile.id, {});
    return NextResponse.json({ available: true, profile });
  });
}
