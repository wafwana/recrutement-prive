import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { candidateProfileSchema } from "@/lib/validation";
import { resolveTaxonomyCodes, taxonomyCodesForIds } from "@/lib/taxonomy/resolve";

export async function GET() {
  let session = getActiveSessionContext();
  if (!session) {
    try {
      session = await auth();
    } catch {
      // test context or no request scope
    }
  }

  if (!session?.user?.id || session.user.role !== "CANDIDAT") {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const profile = await prisma.candidateProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      userId: true,
      headline: true,
      bio: true,
      location: true,
      country: true,
      phonePrefix: true,
      phone: true,
      skills: true,
      experienceYears: true,
      preferences: true,
      subCategoryIds: true,
      createdAt: true,
      updatedAt: true,
      primaryCategory: { select: { code: true, name: true } },
      documents: { select: { id: true, candidateId: true, name: true, type: true, createdAt: true } },
      applications: {
        select: {
          id: true,
          candidateId: true,
          jobId: true,
          status: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
          job: {
            select: {
              id: true,
              title: true,
              location: true,
              missionType: true,
              status: true,
              jobCategory: { select: { code: true } },
              subCategory: { select: { code: true } },
              company: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  if (!profile) return NextResponse.json(null);
  const { subCategoryIds, primaryCategory, ...rest } = profile;
  return NextResponse.json({
    ...rest,
    primaryCategoryCode: primaryCategory?.code ?? null,
    primaryCategoryName: primaryCategory?.name ?? null,
    subCategoryCodes: await taxonomyCodesForIds(
      Array.isArray(subCategoryIds) ? subCategoryIds.filter((v): v is string => typeof v === "string") : [],
    ),
    applications: profile.applications.map((application) => {
      const { job, ...applicationRest } = application;
      const { jobCategory, subCategory, ...jobRest } = job;
      return { ...applicationRest, job: { ...jobRest, categoryCode: jobCategory?.code ?? null, subCategoryCode: subCategory?.code ?? null } };
    }),
  });
}

export async function PUT(request: Request) {
  let session = getActiveSessionContext();
  if (!session) {
    try {
      session = await auth();
    } catch {
      // test context or no request scope
    }
  }

  if (!session?.user?.id || session.user.role !== "CANDIDAT") {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const parsed = candidateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données du profil invalides", issues: parsed.error.issues }, { status: 400 });
  }

  const rawSubCatCodes = parsed.data.subCategoryCodes;
  const subCategoryCodes = Array.isArray(rawSubCatCodes)
    ? rawSubCatCodes.filter((code): code is string => typeof code === "string" && Boolean(code.trim())).map((code) => code.trim())
    : typeof rawSubCatCodes === "string" && rawSubCatCodes.trim()
    ? rawSubCatCodes.split(",").map((item) => item.trim()).filter(Boolean)
    : [];
  const taxonomy = await resolveTaxonomyCodes(parsed.data.primaryCategoryCode?.trim() || null, subCategoryCodes);
  if (!taxonomy.ok) {
    return NextResponse.json({ error: taxonomy.error }, { status: 400 });
  }
  const primaryCategoryId = taxonomy.value.primaryCategoryId;
  const normalizedSubCategoryIds = taxonomy.value.subCategoryIds;

  const preferences = Array.isArray(parsed.data.preferences)
    ? parsed.data.preferences
    : parsed.data.preferences
      ? parsed.data.preferences.split(",").map((item) => item.trim()).filter(Boolean)
      : [];

  const skills = Array.isArray(parsed.data.skills)
    ? parsed.data.skills
    : parsed.data.skills
      ? parsed.data.skills.split(",").map((item) => item.trim()).filter(Boolean)
      : [];

  const phone = parsed.data.phone ? (parsed.data.phone.startsWith("+") ? parsed.data.phone : `${parsed.data.phonePrefix ?? "+33"} ${parsed.data.phone}`) : null;

  const profile = await prisma.candidateProfile.upsert({
    where: { userId: session.user.id },
    update: {
      headline: parsed.data.headline || null,
      bio: parsed.data.bio || null,
      location: parsed.data.location || null,
      country: parsed.data.country || null,
      phonePrefix: parsed.data.phonePrefix || null,
      phone,
      skills,
      experienceYears: parsed.data.experienceYears ?? null,
      preferences,
      primaryCategoryId,
      subCategoryIds: normalizedSubCategoryIds,
    },
    create: {
      userId: session.user.id,
      headline: parsed.data.headline || null,
      bio: parsed.data.bio || null,
      location: parsed.data.location || null,
      country: parsed.data.country || null,
      phonePrefix: parsed.data.phonePrefix || null,
      phone,
      skills,
      experienceYears: parsed.data.experienceYears ?? null,
      preferences,
      primaryCategoryId,
      subCategoryIds: normalizedSubCategoryIds,
    },
    select: {
      id: true,
      userId: true,
      headline: true,
      bio: true,
      location: true,
      country: true,
      phonePrefix: true,
      phone: true,
      skills: true,
      experienceYears: true,
      preferences: true,
      createdAt: true,
      updatedAt: true,
      primaryCategory: { select: { code: true, name: true } },
    },
  });

  const { primaryCategory, ...profileRest } = profile;
  return NextResponse.json({
    ...profileRest,
    primaryCategoryCode: primaryCategory?.code ?? null,
    primaryCategoryName: primaryCategory?.name ?? null,
    subCategoryCodes,
  });
}
