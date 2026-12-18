import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { findCompanyDuplicates, normalizeCompanyName } from "@/lib/apport-affaires/business";
import { parseSourcingRows } from "@/lib/apport-affaires/crm";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";
import { searchPublicCompaniesByQuery } from "@/lib/company/public-registry";
import { pole1CompanyToNetworkCompany, registryToNetworkCompany } from "@/lib/apport-affaires/passerelles";

// Sourcing commercial gouverné : import OWNER (lignes JSON ou CSV) dans le
// réseau Pôle 4, provenance obligatoire, NON_VERIFIE par défaut, anti-doublons
// nom/SIREN, aucune coordonnée inventée, aucun outreach automatique.

export async function GET(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const params = new URL(request.url).searchParams;
    // Passerelles sourcing Pôle 1 : registre public et entreprises clientes,
    // candidates à l'import OWNER, coordonnées jamais exposées ici.
    const registryQuery = (params.get("registry") || "").trim().slice(0, 120);
    if (registryQuery) {
      const identities = await searchPublicCompaniesByQuery(registryQuery).catch(() => null);
      if (!identities) return NextResponse.json({ error: "Registre public indisponible, réessayez." }, { status: 503 });
      return NextResponse.json({ available: true, registry: identities.map((i) => ({
        name: i.name, siren: i.siren, siret: i.siret, apeCode: i.apeCode,
        city: i.city, country: i.country, website: i.website, sourceUrl: i.sourceUrl,
      })) });
    }
    if (params.get("pole1") === "1") {
      const q = (params.get("q") || "").trim().slice(0, 200);
      const companies = await prisma.company.findMany({
        where: { status: "ACTIVE", ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}) },
        orderBy: { createdAt: "desc" }, take: 100,
        select: { id: true, name: true, siren: true, siret: true, apeCode: true, website: true, country: true },
      });
      return NextResponse.json({ available: true, pole1Companies: companies });
    }
    const q = (params.get("q") || "").trim().slice(0, 200);
    const kind = params.get("kind") || undefined;
    const country = params.get("country") || undefined;
    const sector = params.get("sector") || undefined;
    const companies = await prisma.businessNetworkCompany.findMany({
      where: {
        status: "ACTIF",
        ...(kind ? { kind } : {}),
        ...(country ? { country: { contains: country, mode: "insensitive" as const } } : {}),
        ...(sector ? { sector: { contains: sector, mode: "insensitive" as const } } : {}),
        ...(q ? { OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { normalizedName: { contains: normalizeCompanyName(q) } },
          { siren: { contains: q.replace(/\D/g, "") || q } },
        ] } : {}),
      },
      orderBy: { createdAt: "desc" }, take: 200,
      select: {
        id: true, name: true, kind: true, sector: true, country: true, city: true,
        siren: true, sourceType: true, sourceRef: true, sourceCollectedAt: true,
        verificationStatus: true, createdAt: true,
      },
    });
    return NextResponse.json({ available: true, companies });
  });
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    // Import unitaire par passerelle : registre public (par SIREN recherché)
    // ou entreprise Pôle 1, anti-doublons, provenance conservée.
    if (body?.action === "import-registry" || body?.action === "import-pole1") {
      let draft = null;
      if (body.action === "import-registry") {
        const siren = typeof body.siren === "string" ? body.siren.replace(/\D/g, "") : "";
        if (siren.length !== 9) return NextResponse.json({ error: "SIREN requis (9 chiffres)." }, { status: 400 });
        const identities = await searchPublicCompaniesByQuery(siren).catch(() => null);
        const identity = identities?.find((i) => i.siren === siren);
        if (!identity) return NextResponse.json({ error: "Entreprise introuvable au registre public." }, { status: 404 });
        draft = registryToNetworkCompany(identity, body.kind);
      } else {
        const companyId = typeof body.companyId === "string" ? body.companyId : "";
        const company = companyId ? await prisma.company.findUnique({
          where: { id: companyId },
          select: { name: true, siren: true, siret: true, apeCode: true, website: true, country: true, sourceUrl: true, sourceCollectedAt: true },
        }) : null;
        if (!company) return NextResponse.json({ error: "Entreprise Pôle 1 introuvable." }, { status: 404 });
        draft = pole1CompanyToNetworkCompany(company, body.kind);
      }
      if (!draft) return NextResponse.json({ error: "Entreprise non importable (nom manquant)." }, { status: 400 });
      const existing = await prisma.businessNetworkCompany.findMany({
        where: { status: "ACTIF" }, select: { id: true, name: true, normalizedName: true, siren: true }, take: 2000,
      });
      const duplicates = findCompanyDuplicates({ name: draft.name, siren: draft.siren }, existing);
      if (duplicates.length) return NextResponse.json({ available: true, created: 0, duplicates }, { status: 409 });
      const company = await prisma.businessNetworkCompany.create({
        data: { ...draft, createdByUserId: actor.userId },
        select: { id: true, name: true, siren: true, kind: true, verificationStatus: true },
      });
      await auditPole4(actor, "POLE4_SOURCING_GATEWAY_IMPORT", "BusinessNetworkCompany", company.id,
        { action: body.action, sourceType: draft.sourceType });
      return NextResponse.json({ available: true, created: 1, company }, { status: 201 });
    }
    const parsed = parseSourcingRows(body);
    if (!parsed) {
      return NextResponse.json(
        { error: "Import invalide : provenance (sourceRef) obligatoire et lignes ou CSV requis. Aucune coordonnée inventée." },
        { status: 400 },
      );
    }
    const existing = await prisma.businessNetworkCompany.findMany({
      where: { status: "ACTIF" }, select: { id: true, name: true, normalizedName: true, siren: true }, take: 2000,
    });
    let created = 0;
    let duplicates = 0;
    for (const row of parsed.rows) {
      if (findCompanyDuplicates({ name: row.name, siren: row.siren }, existing).length) {
        duplicates += 1;
        continue;
      }
      const company = await prisma.businessNetworkCompany.create({
        data: {
          name: row.name, normalizedName: normalizeCompanyName(row.name), siren: row.siren,
          kind: row.kind, sector: row.sector, country: row.country, city: row.city,
          website: row.website, sizeBand: row.sizeBand,
          sourceType: parsed.sourceType, sourceRef: parsed.sourceRef,
          sourceCollectedAt: new Date(), verificationStatus: "NON_VERIFIE",
          createdByUserId: actor.userId,
        },
        select: { id: true, name: true, normalizedName: true, siren: true },
      });
      existing.push(company);
      created += 1;
    }
    await auditPole4(actor, "POLE4_SOURCING_IMPORT", "BusinessNetworkCompany", "import",
      { created, duplicates, rejected: parsed.rejected, sourceType: parsed.sourceType });
    return NextResponse.json(
      { available: true, created, duplicates, rejected: parsed.rejected },
      { status: 201 },
    );
  });
}
