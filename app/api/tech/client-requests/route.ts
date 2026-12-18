import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { TECH_SERVICE_TYPES, parseTechQualification } from "@/lib/tech/client-request";


export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.companyId !== "string" || typeof body.serviceType !== "string" || typeof body.description !== "string") {
      return NextResponse.json({ error: "Entreprise, type de besoin et description requis." }, { status: 400 });
    }

    let access;
    try {
      access = await requireCompanyAccess(body.companyId);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Accès entreprise refusé." },
        { status: 403 },
      );
    }

    const serviceType = body.serviceType.trim();
    const description = body.description.trim();
    if (!(TECH_SERVICE_TYPES as readonly string[]).includes(serviceType) || description.length < 10 || description.length > 5000) {
      return NextResponse.json({ error: "Le besoin doit contenir entre 10 et 5 000 caractères." }, { status: 400 });
    }
    const qualification = parseTechQualification(body.qualification);
    if (!qualification) {
      return NextResponse.json({ error: "Qualification invalide : vérifiez les champs complémentaires." }, { status: 400 });
    }
    const company = await prisma.company.findUnique({
      where: { id: access.companyId },
      select: { id: true, name: true, siren: true, siret: true, country: true, website: true, apeCode: true },
    });
    if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
    const prospect = await prisma.$transaction(async (tx) => {
      const created = await tx.techProspect.create({
        data: {
          companyName: company.name,
          siren: company.siren,
          siret: company.siret,
          country: company.country,
          website: company.website,
          sector: company.apeCode ? "Code APE/NAF " + company.apeCode : null,
          leadSource: "POLE_1_COMPANY_CLIENT",
          projectNeed: serviceType,
          notes: description,
          status: "CDC_RECU",
          priority: "MOYENNE",
          detectionSignals: {
            source: "POLE_1_COMPANY_CLIENT",
            sourceCompanyId: company.id,
            submittedByUserId: access.userId,
            submittedAt: new Date().toISOString(),
            qualification,
          },
          createdByUserId: access.userId,
        },
      });
      await tx.techProspectEvent.create({
        data: {
          eventType: "CLIENT_REQUEST_SUBMITTED",
          note: "Demande de prestation déposée depuis l'espace entreprise.",
          actorUserId: access.userId,
          actorRole: "ENTREPRISE",
          techProspectId: created.id,
        },
      });
      await tx.ownerNotification.create({
        data: {
          title: "Nouvelle demande Pôle 2",
          message: "Une entreprise a déposé une demande de solution technologique (" + serviceType + "). À qualifier dans le cockpit Solutions technologiques.",
          senderName: company.name,
          senderRole: "ENTREPRISE",
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: access.userId, actorRole: "ENTREPRISE",
          action: "TECH_CLIENT_REQUEST_SUBMITTED", targetType: "TECH_PROSPECT", targetId: created.id,
          details: { serviceType, budgetBand: qualification.budgetBand, timeline: qualification.timeline },
        },
      });
      return created;
    });
    return NextResponse.json({ requestId: prospect.id, message: "Votre demande a bien été transmise." }, { status: 201 });
  } catch (error) {
    console.error("[tech client request] failed to persist company request", error);
    return NextResponse.json({ error: "Impossible d'enregistrer votre demande pour le moment." }, { status: 500 });
  }
}
