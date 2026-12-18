import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { parseTrainerProfileUpdate, profileStatusFromApplication } from "@/lib/formation/foundations";
import { listTrainingRecords } from "@/lib/formation/request-store";
import {
  auditFoundation, getFoundationsActor, getOwnTrainerProfile, notifyOwnerFoundation,
  trainerProfileSelect, withFoundations,
} from "@/lib/formation/foundations-server";

// Profil complémentaire formateur rattaché au compte existant (aucun rôle
// dédié). Création raccordée à la candidature #464 : sans candidature
// formateur en cours pour ce compte, aucun profil n'est créé (fail-closed).
export async function GET() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await prisma.trainerProfile.findUnique({
      where: { userId: actor.userId }, select: trainerProfileSelect,
    });
    return NextResponse.json({ available: true, profile });
  });
}

export async function POST() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN n'ont pas de profil formateur." }, { status: 403 });
    }
    const existing = await getOwnTrainerProfile(actor.userId);
    if (existing) return NextResponse.json({ error: "Un profil formateur existe déjà pour ce compte." }, { status: 409 });

    const applications = (await listTrainingRecords())
      .filter((r) => r.kind === "FORMATEUR" && r.userId === actor.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const application = applications.find((r) => profileStatusFromApplication(r.status) !== null);
    if (!application) {
      return NextResponse.json(
        { error: "Déposez d'abord une candidature formateur : le profil complémentaire s'y rattache." },
        { status: 409 },
      );
    }
    const payload = application.payload as Record<string, unknown>;
    const input = parseTrainerProfileUpdate({
      category: payload.category, presentation: payload.presentation, expertise: payload.expertise,
      zones: payload.zones, modality: payload.modality, languages: payload.languages,
    });
    if (!input) return NextResponse.json({ error: "Candidature formateur incomplète : reprenez la candidature." }, { status: 422 });

    const verificationStatus = profileStatusFromApplication(application.status)!;
    const profile = await prisma.trainerProfile.create({
      data: {
        userId: actor.userId,
        applicationRecordId: application.id,
        displayCode: `FORMATEUR-${randomBytes(4).toString("hex").toUpperCase()}`,
        category: input.category, presentation: input.presentation, expertise: input.expertise,
        zones: input.zones, modality: input.modality, languages: input.languages ?? null,
        verificationStatus,
        verifiedAt: verificationStatus === "VERIFIE" ? new Date() : null,
      },
      select: trainerProfileSelect,
    });
    await auditFoundation(actor, "POLE3_TRAINER_PROFILE_CREATED", "TrainerProfile", profile.id,
      { applicationRecordId: application.id, verificationStatus });
    await notifyOwnerFoundation(
      "Pôle 3 — profil formateur créé",
      `Profil ${profile.displayCode} en statut ${verificationStatus}. Ouvrir les fondations Pôle 3 pour vérifier.`,
      actor.role,
    );
    return NextResponse.json({ available: true, profile }, { status: 201 });
  });
}

export async function PATCH(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN n'ont pas de profil formateur." }, { status: 403 });
    }
    const existing = await getOwnTrainerProfile(actor.userId);
    if (!existing) return NextResponse.json({ error: "Aucun profil formateur pour ce compte." }, { status: 404 });
    if (existing.verificationStatus === "REFUSE" || existing.verificationStatus === "SUSPENDU") {
      return NextResponse.json({ error: "Profil suspendu ou refusé : contactez le cabinet." }, { status: 403 });
    }
    const input = parseTrainerProfileUpdate(await request.json().catch(() => null));
    if (!input) return NextResponse.json({ error: "Profil formateur incomplet ou invalide." }, { status: 400 });

    // Changement de catégorie = nouvelle vérification OWNER (fail-closed).
    const categoryChanged = input.category !== existing.category;
    const profile = await prisma.trainerProfile.update({
      where: { id: existing.id },
      data: {
        category: input.category, presentation: input.presentation, expertise: input.expertise,
        zones: input.zones, modality: input.modality, languages: input.languages ?? null,
        publicHeadline: input.publicHeadline ?? null,
        ...(categoryChanged
          ? { verificationStatus: "EN_ATTENTE_VERIFICATION", verifiedAt: null, verifiedByUserId: null }
          : {}),
      },
      select: trainerProfileSelect,
    });
    await auditFoundation(actor, "POLE3_TRAINER_PROFILE_UPDATED", "TrainerProfile", profile.id, { categoryChanged });
    if (categoryChanged) {
      await notifyOwnerFoundation(
        "Pôle 3 — catégorie formateur modifiée",
        `Profil ${profile.displayCode} repassé en attente de vérification après changement de catégorie.`,
        actor.role,
      );
    }
    return NextResponse.json({ available: true, profile });
  });
}
