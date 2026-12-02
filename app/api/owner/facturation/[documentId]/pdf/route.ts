import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { archiveBillingDocumentPdf } from "@/lib/owner/archive-billing-document";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ documentId: string }> }) {
  const activeSession = getActiveSessionContext();
  const session = activeSession || await auth();
  const actorId = typeof session?.user?.id === "string" ? session.user.id : "";
  const role = typeof session?.user?.role === "string" ? session.user.role : "";
  if (!actorId || role !== "OWNER" || !(await hasPermission(actorId, role, "FACTURATION"))) {
    return NextResponse.json({ error: "L’accès aux PDF de facturation est réservé à l’OWNER." }, { status: 403 });
  }
  const email = typeof session?.user?.email === "string" ? session.user.email : "";
  if (!email) return NextResponse.json({ error: "Adresse OWNER indisponible pour l’archivage du document." }, { status: 400 });
  const { documentId } = await context.params;
  const invoice = await prisma.recruitmentInvoice.findUnique({ where: { id: documentId } });
  if (!invoice) return NextResponse.json({ error: "Document financier introuvable." }, { status: 404 });
  try {
    const archived = await prisma.$transaction((tx) => archiveBillingDocumentPdf(tx, invoice, { id: actorId, email }));
    const body = new ArrayBuffer(archived.fileData.byteLength);
    new Uint8Array(body).set(archived.fileData);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${encodeURIComponent(archived.name)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[billing-pdf] generation failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "PDF impossible à générer ou archiver." }, { status: 500 });
  }
}
