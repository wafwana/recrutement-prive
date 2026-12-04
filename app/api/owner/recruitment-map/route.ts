import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";
import { resolveCountryLocation } from "@/lib/geo/country-location";

const LAYER_LIMIT = 500;

function safeSourceUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role || !["OWNER", "ADMIN", "CONSULTANT"].includes(role)) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  if (!(await hasPermission(userId, role, "CRM"))) {
    return NextResponse.json({ error: "Permission CRM requise." }, { status: 403 });
  }

  const [canCompanies, canJobs, canSourcing, canPartners, canCandidates] = await Promise.all([
    hasPermission(userId, role, "COMPANIES_MANAGE"),
    hasPermission(userId, role, "JOBS_MANAGE"),
    Promise.all([
      hasPermission(userId, role, "SOURCING"),
      hasPermission(userId, role, "ENTERPRISE_OFFER_SOURCING"),
    ]).then(([general, enterprise]) => general || enterprise),
    hasPermission(userId, role, "PARTNERS_MANAGE"),
    hasPermission(userId, role, "CANDIDATES_VIEW"),
  ]);

  const [companies, companyCount, jobs, jobCount, sourcedOffers, sourcedOfferCount, partners, partnerCount, candidateCountries] = await Promise.all([
    canCompanies ? prisma.company.findMany({
      where: { status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      take: LAYER_LIMIT,
      select: { id: true, name: true, country: true, sourceType: true, sourceUrl: true, sourceCollectedAt: true, updatedAt: true },
    }) : Promise.resolve([]),
    canCompanies ? prisma.company.count({ where: { status: "ACTIVE" } }) : Promise.resolve(0),
    canJobs ? prisma.job.findMany({
      where: { status: "OPEN", company: { status: "ACTIVE" } },
      orderBy: { updatedAt: "desc" },
      take: LAYER_LIMIT,
      select: {
        id: true, title: true, status: true, updatedAt: true,
        company: { select: { id: true, name: true, country: true, apeCode: true } },
      },
    }) : Promise.resolve([]),
    canJobs ? prisma.job.count({ where: { status: "OPEN", company: { status: "ACTIVE" } } }) : Promise.resolve(0),
    canSourcing ? prisma.enterpriseSourcedOffer.findMany({
      where: { company: { status: "ACTIVE" }, externalJob: { source: { not: "" } } },
      orderBy: { updatedAt: "desc" },
      take: LAYER_LIMIT,
      select: {
        id: true, status: true, selectedCountry: true, analyzedAt: true, updatedAt: true,
        company: { select: { name: true, apeCode: true } },
        externalJob: { select: { title: true, companyName: true, country: true, city: true, source: true, sourceUrl: true, sourceCollectedAt: true } },
      },
    }) : Promise.resolve([]),
    canSourcing ? prisma.enterpriseSourcedOffer.count({ where: { company: { status: "ACTIVE" }, externalJob: { source: { not: "" } } } }) : Promise.resolve(0),
    canPartners ? prisma.partner.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      take: LAYER_LIMIT,
      select: {
        id: true, officialName: true, usualName: true, category: true, status: true, country: true, region: true, city: true,
        source: true, sourceUrl: true, discoveredAt: true, lastVerifiedAt: true, updatedAt: true,
      },
    }) : Promise.resolve([]),
    canPartners ? prisma.partner.count({ where: { status: { not: "ARCHIVED" } } }) : Promise.resolve(0),
    canCandidates ? prisma.candidateProfile.groupBy({
      by: ["country"],
      where: { status: "ACTIVE", country: { not: null } },
      _count: { _all: true },
    }) : Promise.resolve([]),
  ]);

  const visibleCandidateCountries = candidateCountries.filter((entry) => entry.country && entry._count._all >= 5);

  const prospects = [
    ...companies.map((company) => ({
      id: `company:${company.id}`, companyName: company.name, country: company.country, region: null, city: null,
      sector: null, status: "Entreprise active", priority: "", createdAt: company.updatedAt.toISOString(),
      updatedAt: company.updatedAt.toISOString(), evidenceType: "COMPANY" as const, source: company.sourceType,
      sourceUrl: safeSourceUrl(company.sourceUrl), collectedAt: company.sourceCollectedAt?.toISOString() ?? null, verifiedAt: null,
      href: "/espace/owner/crm#entreprises",
    })),
    ...jobs.map((job) => ({
      id: `job:${job.id}`, companyName: job.title, country: job.company.country, region: null, city: null,
      sector: job.company.apeCode, status: "Offre publiée", priority: "", createdAt: job.updatedAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(), evidenceType: "OPEN_JOB" as const, source: job.company.name,
      sourceUrl: null, collectedAt: job.updatedAt.toISOString(), verifiedAt: null, href: "/espace/owner/offres-vivier",
    })),
    ...sourcedOffers.map((offer) => ({
      id: `signal:${offer.id}`,
      companyName: offer.externalJob.companyName || offer.company.name || offer.externalJob.title,
      country: offer.externalJob.country || offer.selectedCountry,
      region: null,
      city: offer.externalJob.city,
      sector: offer.company.apeCode,
      status: `Signal · ${offer.status}`,
      priority: "",
      createdAt: offer.updatedAt.toISOString(),
      updatedAt: offer.updatedAt.toISOString(),
      evidenceType: "RECRUITMENT_SIGNAL" as const,
      source: offer.externalJob.source,
      sourceUrl: safeSourceUrl(offer.externalJob.sourceUrl),
      collectedAt: offer.externalJob.sourceCollectedAt?.toISOString() ?? null,
      verifiedAt: null,
      href: "/espace/owner/sourcing",
    })),
    ...partners.map((partner) => ({
      id: `partner:${partner.id}`, companyName: partner.usualName || partner.officialName, country: partner.country,
      region: partner.region, city: partner.city, sector: partner.category, status: `Partenaire · ${partner.status}`,
      priority: "", createdAt: partner.discoveredAt.toISOString(), updatedAt: partner.updatedAt.toISOString(),
      evidenceType: "PARTNER" as const, source: partner.source, sourceUrl: safeSourceUrl(partner.sourceUrl),
      collectedAt: partner.discoveredAt.toISOString(), verifiedAt: partner.lastVerifiedAt?.toISOString() ?? null,
      href: "/espace/owner/partenaires",
    })),
    ...visibleCandidateCountries.map((entry) => ({
        id: `candidate-pool:${entry.country}`,
        companyName: `Vivier candidat agrégé (${entry._count._all} profils)`,
        country: entry.country,
        region: null,
        city: null,
        sector: null,
        status: "Agrégat anonyme · seuil minimum 5",
        priority: "",
        createdAt: "",
        updatedAt: "",
        evidenceType: "CANDIDATE_POOL" as const,
        source: "Dossier candidat · localisation de profil",
        sourceUrl: null,
        collectedAt: null,
        verifiedAt: null,
        href: "/espace/owner/cv-matching",
      })),
  ].map((item) => ({
    ...item,
    location: resolveCountryLocation(item.country),
  }));

  await prisma.auditLog.create({
    data: {
      actorUserId: userId,
      actorRole: role,
      action: "RECRUITMENT_WORLD_MAP_VIEWED",
      targetType: "RECRUITMENT_MAP",
      details: {
        layerCounts: {
          companies: companyCount,
          openJobs: jobCount,
          recruitmentSignals: sourcedOfferCount,
          partners: partnerCount,
          candidateCountryGroups: visibleCandidateCountries.length,
        },
      },
    },
  });

  const total = companyCount + jobCount + sourcedOfferCount + partnerCount + visibleCandidateCountries.length;
  const capped = [companyCount, jobCount, sourcedOfferCount, partnerCount].some((count) => count > LAYER_LIMIT);

  return NextResponse.json({ total, capped, prospects }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
