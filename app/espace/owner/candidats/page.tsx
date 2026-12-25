import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import {
  candidateDirectoryConditions,
  candidateDirectoryOrderBy,
  candidateMatchesScanFilters,
  DIRECTORY_MAX_SCAN,
  DIRECTORY_PAGE_SIZE,
  hasDirectoryFilters,
  needsDirectoryScan,
  parseCandidateDirectorySearch,
  type CandidateDirectoryFilters,
} from "@/lib/owner/candidate-directory-search";
import { prisma } from "@/lib/prisma";
import { getTaxonomyOptions } from "@/lib/taxonomy/rp-taxonomy";
import { resolveTaxonomyCodes } from "@/lib/taxonomy/resolve";

type PageProps = {
  searchParams: Promise<{
    status?: string;
    q?: string;
    secteur?: string;
    sousCategorie?: string;
    competences?: string;
    lieu?: string;
    mobilite?: string;
    mode?: string;
    tri?: string;
    page?: string;
    fiche?: string;
  }>;
};

const MOBILITY_LABELS: Record<string, string> = {
  LOCAL: "Mobilité locale",
  NATIONAL: "Mobilité nationale",
  INTERNATIONAL: "Mobilité internationale",
  RELOCATION: "Déménagement possible",
};

const WORK_MODE_LABELS: Record<string, string> = {
  ONSITE: "Sur site",
  HYBRID: "Hybride",
  REMOTE: "Télétravail intégral",
};

function directoryHref(
  filters: CandidateDirectoryFilters,
  selectedStatus: string,
  overrides: Partial<Record<string, string | number | null>> = {},
): string {
  const params = new URLSearchParams();
  const values: Record<string, string | number | null> = {
    status: selectedStatus,
    q: filters.q || null,
    secteur: filters.secteur,
    sousCategorie: filters.sousCategorie,
    competences: filters.competences.join(", ") || null,
    lieu: filters.lieu || null,
    mobilite: filters.mobilite,
    mode: filters.mode,
    tri: filters.tri === "recent" ? null : filters.tri,
    page: filters.page > 1 ? filters.page : null,
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `/espace/owner/candidats?${query}` : "/espace/owner/candidats";
}

export default async function OwnerCandidatesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role) redirect("/connexion");

  const isOwner = role === "OWNER";
  const canViewCandidates = isOwner || role === "ADMIN" && await hasPermission(userId, role, "CANDIDATES_VIEW");
  const canManageCandidates = isOwner || role === "ADMIN" && await hasPermission(userId, role, "CANDIDATES_MANAGE");
  if (!canViewCandidates && !canManageCandidates) redirect("/espace");

  const [canViewDocuments, canDepositDocuments] = isOwner
    ? [true, true]
    : await Promise.all([
        hasPermission(userId, role, "DOCUMENTS_VIEW"),
        hasPermission(userId, role, "DOCUMENTS_DEPOSIT"),
      ]);

  const selectedStatus = isOwner && params.status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE";
  const provisionalCvCount = isOwner
    ? await prisma.cvIntake.count({ where: { candidateId: null } })
    : 0;

  // Recherche CVthèque : codes taxonomiques résolus côté serveur uniquement,
  // filtres invalides fail-closed (aucun résultat, jamais la liste élargie).
  const parsed = parseCandidateDirectorySearch(params);
  const filters = parsed.filters;
  let searchError: string | null = parsed.ok ? null : parsed.error;
  let resolvedPrimaryCategoryId: string | null = null;
  let resolvedSubCategoryId: string | null = null;
  if (!searchError && filters.secteur) {
    const resolved = await resolveTaxonomyCodes(
      filters.secteur,
      filters.sousCategorie ? [filters.sousCategorie] : [],
    );
    if (!resolved.ok) {
      searchError = "Le secteur ou la sous-catégorie sélectionné est invalide ou inactif.";
    } else {
      resolvedPrimaryCategoryId = resolved.value.primaryCategoryId;
      resolvedSubCategoryId = resolved.value.subCategoryIds[0] ?? null;
    }
  }

  const baseWhere: Prisma.UserWhereInput = selectedStatus === "ACTIVE"
    ? {
        OR: [
          { role: "CANDIDAT", status: "ACTIVE" },
          ...(isOwner ? [{ id: userId, role: "OWNER" as const, status: "ACTIVE" as const }] : []),
        ],
      }
    : { role: "CANDIDAT", status: "ARCHIVED" };
  const ficheId = typeof params.fiche === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(params.fiche) ? params.fiche : null;
  const where = {
    ...baseWhere,
    ...(ficheId ? { id: ficheId } : {}),
    AND: candidateDirectoryConditions(filters, {
      primaryCategoryId: resolvedPrimaryCategoryId,
      subCategoryId: resolvedSubCategoryId,
    }),
  };
  const orderBy = candidateDirectoryOrderBy(filters.tri);

  const cardSelect = {
    id: true,
    name: true,
    email: true,
    role: true,
    status: true,
    createdAt: true,
    candidat: {
      select: {
        id: true,
        status: true,
        headline: true,
        location: true,
        country: true,
        experienceYears: true,
        skills: true,
        primaryCategory: { select: { name: true } },
        documents: canViewDocuments
          ? { select: { id: true, name: true, type: true, docType: true, createdAt: true }, orderBy: { createdAt: "desc" as const } }
          : false,
      },
    },
  } as const;

  let total = 0;
  let scanTruncated = false;
  let candidates: Awaited<ReturnType<typeof prisma.user.findMany<{ select: typeof cardSelect }>>> = [];
  if (!searchError) {
    if (needsDirectoryScan(filters)) {
      // Compétences / mobilité vivent dans des colonnes Json : analyse
      // bornée côté serveur, puis pagination sur les correspondances.
      const scanned = await prisma.user.findMany({
        where,
        orderBy,
        take: DIRECTORY_MAX_SCAN + 1,
        select: { id: true, candidat: { select: { skills: true, preferences: true } } },
      });
      scanTruncated = scanned.length > DIRECTORY_MAX_SCAN;
      const matchedIds = scanned
        .slice(0, DIRECTORY_MAX_SCAN)
        .filter((row) => candidateMatchesScanFilters(row.candidat, filters))
        .map((row) => row.id);
      total = matchedIds.length;
      const pageIds = matchedIds.slice(
        (filters.page - 1) * DIRECTORY_PAGE_SIZE,
        filters.page * DIRECTORY_PAGE_SIZE,
      );
      if (pageIds.length > 0) {
        const rows = await prisma.user.findMany({
          where: { ...where, id: { in: pageIds } },
          select: cardSelect,
        });
        const byId = new Map(rows.map((row) => [row.id, row]));
        candidates = pageIds
          .map((id) => byId.get(id))
          .filter((row): row is (typeof rows)[number] => Boolean(row));
      }
    } else {
      total = await prisma.user.count({ where });
      candidates = await prisma.user.findMany({
        where,
        orderBy,
        skip: (filters.page - 1) * DIRECTORY_PAGE_SIZE,
        take: DIRECTORY_PAGE_SIZE,
        select: cardSelect,
      });
    }
  }
  const totalPages = Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE));
  const filtersActive = hasDirectoryFilters(filters);
  const taxonomyOptions = getTaxonomyOptions("fr");
  const inputClassName =
    "mt-2 w-full border border-white/15 bg-[#111] px-3 py-2 text-sm text-white outline-none focus:border-[#c7a15a]";
  const labelClassName = "block text-xs text-white/60";

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))] md:py-20">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">{isOwner ? "Owner" : "Administration"} · Candidats</p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Base candidats.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/50">
            Gérez les dossiers candidats et leurs documents depuis le registre existant. Les documents originaux et l’historique sont conservés.
          </p>
        </div>
        <Link href={isOwner ? "/espace/owner" : "/espace/admin"} className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65 hover:border-[#c7a15a] hover:text-[#c7a15a]">
          ← Retour au cockpit
        </Link>
      </div>

      {isOwner ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#111] p-4">
          <div className="flex gap-3 text-xs">
            <Link href={directoryHref(filters, "ACTIVE", { page: null })} className={selectedStatus === "ACTIVE" ? "text-[#c7a15a]" : "text-white/55"}>Candidats actifs</Link>
            <Link href={directoryHref(filters, "ARCHIVED", { page: null })} className={selectedStatus === "ARCHIVED" ? "text-[#c7a15a]" : "text-white/55"}>Archives</Link>
          </div>
          <Link href="/espace/owner/cv-intake" className="text-xs text-[#c7a15a] hover:underline">
            CV importés à qualifier · {provisionalCvCount.toLocaleString("fr-FR")} · Ouvrir le registre →
          </Link>
        </div>
      ) : null}

      <form method="get" action="/espace/owner/candidats" className="mt-8 border border-white/10 bg-[#111] p-5" aria-label="Recherche dans la CVthèque">
        <input type="hidden" name="status" value={selectedStatus} />
        <fieldset>
          <legend className="text-[10px] uppercase tracking-[0.2em] text-[#c7a15a]">Recherche et filtres</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className={`${labelClassName} sm:col-span-2`} htmlFor="cvtheque-q">
              Texte (nom, fonction, localisation)
              <input id="cvtheque-q" name="q" type="search" maxLength={80} defaultValue={filters.q} className={inputClassName} placeholder="Ex. directeur industriel" />
            </label>
            <label className={labelClassName} htmlFor="cvtheque-secteur">
              Secteur
              <select id="cvtheque-secteur" name="secteur" defaultValue={filters.secteur ?? ""} className={inputClassName}>
                <option value="">Tous les secteurs</option>
                {taxonomyOptions.map((sector) => (
                  <option key={sector.code} value={sector.code}>{sector.name}</option>
                ))}
              </select>
            </label>
            <label className={labelClassName} htmlFor="cvtheque-sous-categorie">
              Sous-catégorie
              <select id="cvtheque-sous-categorie" name="sousCategorie" defaultValue={filters.sousCategorie ?? ""} className={inputClassName}>
                <option value="">Toutes les sous-catégories</option>
                {taxonomyOptions.map((sector) => (
                  <optgroup key={sector.code} label={sector.name}>
                    {sector.subcategories.map((sub) => (
                      <option key={sub.code} value={sub.code}>{sub.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className={labelClassName} htmlFor="cvtheque-competences">
              Compétences (séparées par des virgules)
              <input id="cvtheque-competences" name="competences" type="text" maxLength={220} defaultValue={filters.competences.join(", ")} className={inputClassName} placeholder="Ex. lean, SAP" />
            </label>
            <label className={labelClassName} htmlFor="cvtheque-lieu">
              Localisation / pays
              <input id="cvtheque-lieu" name="lieu" type="text" maxLength={80} defaultValue={filters.lieu} className={inputClassName} placeholder="Ex. Lille, France" />
            </label>
            <label className={labelClassName} htmlFor="cvtheque-mobilite">
              Mobilité déclarée
              <select id="cvtheque-mobilite" name="mobilite" defaultValue={filters.mobilite ?? ""} className={inputClassName}>
                <option value="">Toutes</option>
                {Object.entries(MOBILITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className={labelClassName} htmlFor="cvtheque-mode">
              Mode de travail déclaré
              <select id="cvtheque-mode" name="mode" defaultValue={filters.mode ?? ""} className={inputClassName}>
                <option value="">Tous</option>
                {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className={labelClassName} htmlFor="cvtheque-tri">
              Tri
              <select id="cvtheque-tri" name="tri" defaultValue={filters.tri} className={inputClassName}>
                <option value="recent">Plus récents d’abord</option>
                <option value="ancien">Plus anciens d’abord</option>
                <option value="nom">Nom (A → Z)</option>
                <option value="experience">Expérience décroissante</option>
              </select>
            </label>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button type="submit" className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] hover:bg-[#c7a15a] hover:text-black">
              Rechercher
            </button>
            {filtersActive ? (
              <Link href={directoryHref({ ...filters, q: "", secteur: null, sousCategorie: null, competences: [], lieu: "", mobilite: null, mode: null, page: 1 }, selectedStatus)} className="text-xs text-white/55 hover:text-[#c7a15a] hover:underline">
                Réinitialiser les filtres
              </Link>
            ) : null}
            <p className="text-[11px] text-white/40">
              La mobilité et le mode de travail ne correspondent qu’aux préférences déclarées par le candidat.
            </p>
          </div>
        </fieldset>
      </form>

      {searchError ? (
        <div role="alert" className="mt-6 border border-red-400/40 bg-red-950/30 p-5 text-sm text-red-200">
          {searchError} Aucun candidat n’est affiché pour ce filtre.
        </div>
      ) : (
        <p aria-live="polite" className="mt-6 text-sm text-white/50">
          {total.toLocaleString("fr-FR")} candidat{total > 1 ? "s" : ""}
          {filtersActive ? " correspondant aux filtres" : ""}
          {total > 0 ? ` · page ${Math.min(filters.page, totalPages)} sur ${totalPages}` : ""}
          {scanTruncated
            ? ` · analyse limitée aux ${DIRECTORY_MAX_SCAN.toLocaleString("fr-FR")} dossiers les plus récents selon le tri, affinez les filtres pour un résultat exhaustif`
            : ""}
        </p>
      )}

      <div className="mt-6 grid gap-5">
        {candidates.map((candidate) => {
          const profile = candidate.candidat;
          const categoryName = profile?.primaryCategory?.name;
          const category = categoryName && typeof categoryName === "object" && !Array.isArray(categoryName)
            ? String((categoryName as Record<string, unknown>).fr ?? "—")
            : typeof categoryName === "string" ? categoryName : "—";
          const declaredSkills = Array.isArray(profile?.skills)
            ? profile.skills.filter((skill): skill is string => typeof skill === "string").slice(0, 8)
            : [];
          return (
            <article key={candidate.id} className="border border-white/10 bg-[#111] p-7">
              <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#c7a15a]">{candidate.id === userId ? "Dossier professionnel OWNER" : "Candidat"} · {candidate.status === "ARCHIVED" ? "Archivé" : "Actif"}</p>
                  <h2 className="mt-2 font-serif text-2xl">{candidate.name || "Nom non renseigné"}</h2>
                  <p className="mt-2 text-sm text-white/45">{candidate.email}</p>
                  {isOwner && profile?.id ? (
                    <Link href={`/espace/owner/candidats/${profile.id}`} className="mt-2 inline-block text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] hover:underline">
                      Ouvrir le dossier intelligent →
                    </Link>
                  ) : null}
                </div>
                {canViewDocuments ? (
                  <div className="text-left md:text-right">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">Documents rattachés</p>
                    <p className="mt-2 font-serif text-2xl text-[#c7a15a]">{profile?.documents.length ?? 0}</p>
                  </div>
                ) : null}
              </div>

              <div className="mt-6 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Fonction</p><p className="mt-2 text-sm text-white/70">{profile?.headline || "—"}</p></div>
                <div><p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Localisation</p><p className="mt-2 text-sm text-white/70">{[profile?.location, profile?.country].filter(Boolean).join(", ") || "—"}</p></div>
                <div><p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Expérience</p><p className="mt-2 text-sm text-white/70">{profile?.experienceYears != null ? `${profile.experienceYears} an(s)` : "—"}</p></div>
                <div><p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Catégorie</p><p className="mt-2 text-sm text-white/70">{category}</p></div>
              </div>

              {declaredSkills.length > 0 ? (
                <div className="mt-5 flex flex-wrap gap-2" aria-label="Compétences déclarées">
                  {declaredSkills.map((skill) => (
                    <span key={skill} className="border border-white/15 px-2 py-1 text-[11px] text-white/60">{skill}</span>
                  ))}
                </div>
              ) : null}

              {canManageCandidates && canDepositDocuments ? (
                <form action="/api/owner/candidates/documents" method="post" encType="multipart/form-data" className="mt-6 grid gap-3 border border-[#c7a15a]/25 bg-black/20 p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                  <input type="hidden" name="candidateUserId" value={candidate.id} />
                  <label className="block text-xs text-white/60">Ajouter un document au dossier de ce candidat
                    <input required type="file" name="file" accept=".pdf,.doc,.docx,.jpg,.jpeg" className="mt-2 block w-full text-xs text-white/70 file:mr-3 file:border-0 file:bg-[#c7a15a] file:px-3 file:py-2 file:text-black" />
                  </label>
                  <label className="block text-xs text-white/60">Type de document
                    <select name="docType" defaultValue="AUTRE" className="mt-2 w-full border border-white/15 bg-[#111] px-3 py-2 text-sm text-white">
                      <option value="CV">CV</option><option value="DIPLOME">Diplôme</option><option value="CERTIFICAT">Certificat</option><option value="IDENTITE">Identité</option><option value="AUTRE">Autre document</option>
                    </select>
                  </label>
                  <button type="submit" className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] hover:bg-[#c7a15a] hover:text-black">Ajouter au dossier</button>
                  <p className="text-[11px] text-white/40 sm:col-span-3">Le dépôt est rattaché au compte candidat, même si sa fiche profil doit encore être créée. Les versions antérieures sont conservées.</p>
                </form>
              ) : null}

              {canViewDocuments ? (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">CV / documents rattachés</p>
                  {profile?.documents.length ? (
                    <div className="mt-3 space-y-2">
                      {profile.documents.map((doc) => (
                        <div key={doc.id} className="flex flex-col gap-2 border border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="text-sm text-white/75">{doc.name}</p>
                            <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/30">{doc.docType || doc.type || "Document"} · ajouté le {new Date(doc.createdAt).toLocaleDateString("fr-FR")}</p>
                          </div>
                          <Link href={`/api/candidats/documents/${doc.id}`} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] hover:underline">Ouvrir le document ↗</Link>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-3 text-sm text-white/40">{profile ? "Aucun CV ou document n’est actuellement rattaché à ce candidat." : "Aucune fiche profil n’est encore créée pour ce compte."}</p>}
                </div>
              ) : null}

              {isOwner && candidate.role === "CANDIDAT" ? (
                <form action="/api/owner/candidates/archive" method="post" className="mt-6 border-t border-white/10 pt-5">
                  <input type="hidden" name="candidateUserId" value={candidate.id} />
                  <input type="hidden" name="action" value={candidate.status === "ARCHIVED" ? "RESTORE" : "ARCHIVE"} />
                  <button type="submit" className="text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] hover:underline">
                    {candidate.status === "ARCHIVED" ? "Réactiver ce candidat" : "Archiver ce candidat"}
                  </button>
                  <p className="mt-2 text-[11px] text-white/35">Archivage réversible : le compte, les candidatures, les documents et l’historique ne sont pas supprimés.</p>
                </form>
              ) : null}
            </article>
          );
        })}

        {!searchError && candidates.length === 0 ? (
          <div className="border border-white/10 bg-[#111] p-8 text-sm text-white/45">
            {total > 0 ? (
              <>
                Cette page ne contient aucun candidat.{" "}
                <Link href={directoryHref(filters, selectedStatus, { page: null })} className="text-[#c7a15a] hover:underline">Revenir à la première page</Link>
              </>
            ) : filtersActive ? (
              <>
                Aucun candidat ne correspond à ces filtres.{" "}
                <Link href={directoryHref({ ...filters, q: "", secteur: null, sousCategorie: null, competences: [], lieu: "", mobilite: null, mode: null, page: 1 }, selectedStatus)} className="text-[#c7a15a] hover:underline">Réinitialiser les filtres</Link>
              </>
            ) : (
              <>Aucun candidat {selectedStatus === "ARCHIVED" ? "archivé" : "actif"} dans ce registre.</>
            )}
          </div>
        ) : null}
      </div>

      {!searchError && totalPages > 1 ? (
        <nav aria-label="Pagination des candidats" className="mt-8 flex flex-wrap items-center justify-between gap-4 text-xs">
          {filters.page > 1 ? (
            <Link href={directoryHref(filters, selectedStatus, { page: filters.page - 1 })} className="border border-white/15 px-4 py-2 uppercase tracking-[0.15em] text-white/65 hover:border-[#c7a15a] hover:text-[#c7a15a]">← Page précédente</Link>
          ) : <span />}
          <span className="text-white/45">Page {Math.min(filters.page, totalPages)} sur {totalPages}</span>
          {filters.page < totalPages ? (
            <Link href={directoryHref(filters, selectedStatus, { page: filters.page + 1 })} className="border border-white/15 px-4 py-2 uppercase tracking-[0.15em] text-white/65 hover:border-[#c7a15a] hover:text-[#c7a15a]">Page suivante →</Link>
          ) : <span />}
        </nav>
      ) : null}
    </section>
  );
}
