import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import ImportPanel from "./ImportPanel";
import {
  CONTACT_IMPORT_CAMPAIGN_PREFIX,
  htmlToPreviewText,
} from "@/lib/outreach/contact-import";

// OWNER seul : import des contacts classés, lots de 25 maximum par pôle,
// aperçu exact du mail avant validation. Aucun envoi depuis cette page.
export default async function OwnerContactImportPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");

  const rows = await prisma.outreachContact.findMany({
    where: {
      campaignKey: { startsWith: CONTACT_IMPORT_CAMPAIGN_PREFIX },
      status: { in: ["QUEUED", "APPROVED"] },
    },
    orderBy: [{ campaignKey: "asc" }, { createdAt: "asc" }],
    take: 1000,
    select: {
      id: true,
      recipientName: true,
      recipientEmail: true,
      source: true,
      campaignKey: true,
      status: true,
      subject: true,
      bodySnapshot: true,
    },
  });

  const lots = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = lots.get(row.campaignKey) || [];
    list.push(row);
    lots.set(row.campaignKey, list);
  }

  return (
    <main className="min-h-screen bg-[#081625] p-6 text-slate-100 md:p-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-orange-400">
            RECRUTEMENT PRIVÉ · OWNER
          </p>
          <h1 className="mt-3 text-4xl font-semibold">Mes contacts importés, par lot</h1>
          <p className="mt-3 max-w-3xl text-slate-300">
            Chemin : espace OWNER → Outreach &amp; Contacts sécurisés → Import
            contacts. Chaque lot fait 25 contacts maximum, par pôle. Lis
            l'aperçu exact, puis valide le lot : rien ne part sans ta validation,
            et la validation elle-même n'envoie rien.
          </p>
        </header>

        <ImportPanel />

        <section className="space-y-4">
          <h2 className="text-2xl font-semibold">
            Lots en file ou validés ({lots.size})
          </h2>
          {lots.size === 0 ? (
            <p className="rounded-3xl border border-white/10 bg-white/5 p-6 text-slate-300">
              Aucun lot pour le moment. Importe ton fichier CSV classé
              ci-dessus : les lots apparaîtront ici avec leur aperçu exact.
            </p>
          ) : (
            [...lots.entries()].map(([campaignKey, contacts]) => {
              const first = contacts[0];
              return (
                <article
                  key={campaignKey}
                  className="rounded-3xl border border-white/10 bg-white/5 p-6"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-semibold">{campaignKey}</h3>
                    <span className="rounded-full bg-orange-500/20 px-3 py-1 text-sm text-orange-200">
                      {contacts.length} contact(s)
                    </span>
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-sm">
                      {contacts.every((contact) => contact.status === "APPROVED")
                        ? "Validé OWNER — non envoyé"
                        : "En file — à valider"}
                    </span>
                  </div>
                  <ul className="mt-4 grid gap-1 text-sm text-slate-300 md:grid-cols-2">
                    {contacts.map((contact) => (
                      <li key={contact.id}>
                        {contact.recipientName || "Contact"} · {contact.recipientEmail}
                      </li>
                    ))}
                  </ul>
                  <details className="mt-4 rounded-2xl bg-slate-900 p-4">
                    <summary className="cursor-pointer font-semibold text-orange-300">
                      Aperçu exact du mail du lot
                    </summary>
                    <p className="mt-3 text-sm text-slate-400">Objet : {first.subject}</p>
                    <pre className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-200">
                      {htmlToPreviewText(first.bodySnapshot || "")}
                    </pre>
                    <p className="mt-2 text-xs text-slate-500">
                      Source et base légale : {first.source}
                    </p>
                  </details>
                </article>
              );
            })
          )}
        </section>
      </div>
    </main>
  );
}
