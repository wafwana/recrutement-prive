import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateBusinessDocument } from "@/lib/apport-affaires/passerelles";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard } from "@/lib/apport-affaires/server";

// Documents Pôle 4 par passerelle socle Pôle 1 : signature réelle puis
// antivirus fail-closed. Empreinte et référence tracées dans le dossier,
// contenu non conservé par ce lot, aucun envoi à la contrepartie.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const opportunityId = form?.get("opportunityId");
    if (!(file instanceof File) || typeof opportunityId !== "string" || !opportunityId) {
      return NextResponse.json({ error: "Fichier et dossier (opportunityId) requis." }, { status: 400 });
    }
    const opportunity = await prisma.businessOpportunity.findUnique({
      where: { id: opportunityId }, select: { id: true, reference: true },
    });
    if (!opportunity) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    const validated = await validateBusinessDocument(file);
    if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: validated.status });
    const exchange = await prisma.businessExchange.create({
      data: {
        opportunityId: opportunity.id, kind: "NOTE",
        title: `Document vérifié : ${validated.reference}`,
        body: `Antivirus socle OK · ${validated.mimeType} · ${validated.size} octets · sha256 ${validated.sha256}`,
        status: "FAIT", doneAt: new Date(), visibility: "OWNER_ONLY", actorUserId: actor.userId,
      },
      select: { id: true, title: true, createdAt: true },
    });
    await auditPole4(actor, "POLE4_DOCUMENT_VALIDATED", "BusinessOpportunity", opportunity.id,
      { sha256: validated.sha256, size: validated.size, mimeType: validated.mimeType });
    return NextResponse.json(
      { available: true, document: { reference: validated.reference, sha256: validated.sha256 }, exchange },
      { status: 201 },
    );
  });
}
