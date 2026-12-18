import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseTrainerAvailabilityInput } from "@/lib/formation/foundations";
import { auditFoundation, getFoundationsActor, getOwnTrainerProfile, withFoundations } from "@/lib/formation/foundations-server";

// Calendrier privé du formateur : visible par lui seul. Les entreprises ne
// reçoivent que des possibilités agrégées par jour (voir missions entreprise).
export async function GET() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Aucun profil formateur pour ce compte." }, { status: 404 });
    const availabilities = await prisma.trainerAvailability.findMany({
      where: { trainerProfileId: profile.id }, orderBy: { startsAt: "asc" },
    });
    return NextResponse.json({ available: true, availabilities });
  });
}

export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Créez d'abord votre profil formateur." }, { status: 409 });
    const input = parseTrainerAvailabilityInput(await request.json().catch(() => null));
    if (!input) return NextResponse.json({ error: "Plage de disponibilité invalide." }, { status: 400 });
    const availability = await prisma.trainerAvailability.create({
      data: {
        trainerProfileId: profile.id, startsAt: input.startsAt, endsAt: input.endsAt,
        kind: input.kind, note: input.note ?? null,
      },
    });
    await auditFoundation(actor, "POLE3_TRAINER_AVAILABILITY_CREATED", "TrainerAvailability", availability.id, { kind: input.kind });
    return NextResponse.json({ available: true, availability }, { status: 201 });
  });
}

export async function DELETE(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Aucun profil formateur pour ce compte." }, { status: 404 });
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Plage introuvable." }, { status: 400 });
    const deleted = await prisma.trainerAvailability.deleteMany({
      where: { id, trainerProfileId: profile.id },
    });
    if (deleted.count === 0) return NextResponse.json({ error: "Plage introuvable." }, { status: 404 });
    await auditFoundation(actor, "POLE3_TRAINER_AVAILABILITY_DELETED", "TrainerAvailability", id);
    return NextResponse.json({ available: true, deleted: true });
  });
}
