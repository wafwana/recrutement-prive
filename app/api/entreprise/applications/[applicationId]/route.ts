import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import {
  applyCompanyApplicationDecision,
  CompanyApplicationError,
  loadCompanyApplicationDetail,
} from "@/lib/company/application-decision";
import { APPLICATION_STATUSES, REJECTION_REASONS } from "@/lib/company/application-pipeline";

const bodySchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  notes: z.string().trim().max(5000).nullable().optional(),
  rejectionReason: z.enum(REJECTION_REASONS).nullable().optional(),
});

async function companyAccessForApplication(applicationId: string) {
  const existing = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { job: { select: { companyId: true } } },
  });
  if (!existing) return null;
  return requireCompanyAccess(existing.job.companyId);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  try {
    const { applicationId } = await params;
    const access = await companyAccessForApplication(applicationId);
    if (!access) return NextResponse.json({ error: "Candidature introuvable" }, { status: 404 });
    const detail = await loadCompanyApplicationDetail(applicationId, access.companyId);
    if (!detail) {
      return NextResponse.json(
        { error: "Candidature introuvable ou non présentée" },
        { status: 404 },
      );
    }
    return NextResponse.json(detail);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Accès refusé" },
      { status: 403 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ applicationId: string }> },
) {
  try {
    const { applicationId } = await params;
    const access = await companyAccessForApplication(applicationId);
    if (!access) return NextResponse.json({ error: "Candidature introuvable" }, { status: 404 });

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Mise à jour invalide" }, { status: 400 });

    const updated = await applyCompanyApplicationDecision({
      applicationId,
      companyId: access.companyId,
      actorUserId: access.userId,
      status: parsed.data.status,
      notes: parsed.data.notes,
      rejectionReason: parsed.data.rejectionReason,
    });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof CompanyApplicationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Impossible de modifier la candidature" },
      { status: 403 },
    );
  }
}
