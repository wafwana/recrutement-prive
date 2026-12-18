import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  findCompanyDuplicates, parseContactInput, parseNetworkCompanyInput,
} from "@/lib/apport-affaires/business";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";

// Réseau d'entreprises Pôle 4, anti-doublons : normalisation du nom et SIREN
// contrôlés avant création ; un doublon probable renvoie 409 avec les
// candidats, l'OWNER confirme explicitement pour créer quand même.
// Distinct du CRM Pôle 1 et des prospects Pôle 2 : aucun dossier n'est copié.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;

    if (body?.action === "contact") {
      const networkCompanyId = typeof body.networkCompanyId === "string" ? body.networkCompanyId : "";
      const company = await prisma.businessNetworkCompany.findUnique({ where: { id: networkCompanyId } });
      if (!company) return NextResponse.json({ error: "Entreprise du réseau introuvable." }, { status: 404 });
      const input = parseContactInput(body);
      if (!input) {
        return NextResponse.json(
          { error: "Contact invalide : une coordonnée exige sa provenance (source), jamais inventée." },
          { status: 400 },
        );
      }
      const contact = await prisma.businessContact.create({
        data: {
          networkCompanyId, fullName: input.fullName, roleTitle: input.roleTitle,
          email: input.email, phone: input.phone, consentStatus: input.consentStatus,
          sourceType: input.sourceType, sourceRef: input.sourceRef,
          sourceCollectedAt: new Date(), verificationStatus: input.verificationStatus,
          verifiedAt: input.verificationStatus === "VERIFIE" ? new Date() : null,
          notes: input.notes, createdByUserId: actor.userId,
        },
      });
      await auditPole4(actor, "POLE4_NETWORK_CONTACT_CREATED", "BusinessContact", contact.id,
        { networkCompanyId, hasEmail: Boolean(contact.email), hasPhone: Boolean(contact.phone) });
      return NextResponse.json({ available: true, contact }, { status: 201 });
    }

    const input = parseNetworkCompanyInput(body);
    if (!input) return NextResponse.json({ error: "Entreprise invalide (nom et SIREN à 9 chiffres si fourni)." }, { status: 400 });
    const existing = await prisma.businessNetworkCompany.findMany({
      where: { status: "ACTIF" }, select: { id: true, name: true, normalizedName: true, siren: true }, take: 1000,
    });
    const duplicates = findCompanyDuplicates({ name: input.name, siren: input.siren }, existing);
    if (duplicates.length && !input.confirmDuplicate) {
      return NextResponse.json(
        {
          error: "Doublon probable dans le réseau : vérifiez avant de créer.",
          duplicates,
        },
        { status: 409 },
      );
    }
    const company = await prisma.businessNetworkCompany.create({
      data: {
        name: input.name, normalizedName: input.normalizedName, legalName: input.legalName,
        siren: input.siren, siret: input.siret, kind: input.kind, sector: input.sector,
        country: input.country, city: input.city, website: input.website, sizeBand: input.sizeBand,
        sourceType: input.sourceType, sourceRef: input.sourceRef, sourceCollectedAt: new Date(),
        verificationStatus: input.verificationStatus,
        verifiedAt: input.verificationStatus === "VERIFIE" ? new Date() : null,
        notes: input.notes, createdByUserId: actor.userId,
      },
    });
    await auditPole4(actor, "POLE4_NETWORK_COMPANY_CREATED", "BusinessNetworkCompany", company.id,
      { kind: company.kind, duplicateConfirmed: duplicates.length > 0 });
    return NextResponse.json({ available: true, company, duplicates }, { status: 201 });
  });
}
