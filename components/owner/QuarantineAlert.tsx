import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";

// Bannière orange OWNER : CV/pièces en quarantaine antivirus, bouton direct
// vers la fiche à accepter/refuser. Aucune impasse : un clic mène à la décision.
export default async function QuarantineAlert() {
  let count = 0;
  let firstId: string | null = null;
  try {
    const docs = await prisma.candidateDocument.findMany({
      where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    count = docs.length;
    firstId = docs[0]?.id ?? null;
  } catch { return null; }
  if (count === 0) return null;
  return (
    <section aria-label="CV en attente de contrôle antivirus" className="border-b-2 border-[#F97316] bg-[#F97316]/20">
      <div className="mx-auto flex w-[min(1280px,calc(100%-32px))] flex-wrap items-center gap-3 py-3 sm:w-[min(1280px,calc(100%-48px))]">
        <span aria-hidden="true" className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#F97316] px-2 text-sm font-bold text-white">{count}</span>
        <p className="text-sm font-semibold text-white">
          {count} CV/pièce{count > 1 ? "s" : ""} en attente de contrôle antivirus — à accepter ou refuser
        </p>
        <span className="ml-auto flex flex-wrap gap-2">
          <Link href={`/espace/owner/cv-en-attente${firstId ? `#doc-${firstId}` : ""}`} className="inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">
            Accepter / refuser →
          </Link>
        </span>
      </div>
    </section>
  );
}
