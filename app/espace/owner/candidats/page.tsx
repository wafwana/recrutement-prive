import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";

type PageProps = { searchParams: Promise<{ status?: string }> };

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

  const candidates = await prisma.user.findMany({
    where: selectedStatus === "ACTIVE"
      ? {
          OR: [
            { role: "CANDIDAT", status: "ACTIVE" },
            ...(isOwner ? [{ id: userId, role: "OWNER" as const, status: "ACTIVE" as const }] : []),
          ],
        }
      : { role: "CANDIDAT", status: "ARCHIVED" },
    orderBy: { createdAt: "desc" },
    select: {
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
          primaryCategory: { select: { name: true } },
          documents: canViewDocuments
            ? { select: { id: true, name: true, type: true, docType: true, createdAt: true }, orderBy: { createdAt: "desc" } }
            : false,
        },
      },
    },
  });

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
            <Link href="/espace/owner/candidats?status=ACTIVE" className={selectedStatus === "ACTIVE" ? "text-[#c7a15a]" : "text-white/55"}>Candidats actifs</Link>
            <Link href="/espace/owner/candidats?status=ARCHIVED" className={selectedStatus === "ARCHIVED" ? "text-[#c7a15a]" : "text-white/55"}>Archives</Link>
          </div>
          <Link href="/espace/owner/cv-intake" className="text-xs text-[#c7a15a] hover:underline">
            CV importés à qualifier · {provisionalCvCount.toLocaleString("fr-FR")} · Ouvrir le registre →
          </Link>
        </div>
      ) : null}

      <div className="mt-10 grid gap-5">
        {candidates.map((candidate) => {
          const profile = candidate.candidat;
          const categoryName = profile?.primaryCategory?.name;
          const category = categoryName && typeof categoryName === "object" && !Array.isArray(categoryName)
            ? String((categoryName as Record<string, unknown>).fr ?? "—")
            : typeof categoryName === "string" ? categoryName : "—";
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

        {candidates.length === 0 ? (
          <div className="border border-white/10 bg-[#111] p-8 text-sm text-white/45">
            Aucun candidat {selectedStatus === "ARCHIVED" ? "archivé" : "actif"} dans ce registre.
          </div>
        ) : null}
      </div>
    </section>
  );
}
