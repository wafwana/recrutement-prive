import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ASSISTANT_IA_ALLOWED_PERMISSIONS, ASSISTANT_IA_EMAIL, ASSISTANT_IA_FORBIDDEN_PERMISSIONS } from "@/lib/auth/assistant-ia";
import AssistantIaActions from "./AssistantIaActions";

export const dynamic = "force-dynamic";

export default async function OwnerAssistantIaPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  const owner = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, status: true } }).catch(() => null);
  if (!owner || owner.role !== "OWNER" || owner.status !== "ACTIVE") redirect("/espace");

  const account = await prisma.user.findUnique({
    where: { email: ASSISTANT_IA_EMAIL },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
  }).catch(() => null);
  const audit = account
    ? await prisma.auditLog.findMany({
        where: { OR: [{ actorUserId: account.id }, { targetId: account.id, action: { startsWith: "ASSISTANT_IA" } }] },
        orderBy: { createdAt: "desc" }, take: 50,
        select: { id: true, actorRole: true, action: true, createdAt: true },
      }).catch(() => [])
    : [];

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Gouvernance OWNER</p>
      <h1 className="mt-4 font-serif text-4xl">Assistant IA technique</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/60">
        Rôle ASSISTANT_IA_TECHNIQUE : assistant IA de l'OWNER uniquement, jamais OWNER ni ADMIN, ne surpasse ni
        l'OWNER ni Inès. Toutes ses actions sont journalisées ici, visibles par l'OWNER seul. Le bouton d'arrêt
        suspend immédiatement le compte et bloque sa connexion.
      </p>
      <div className="mt-8 rounded border border-white/10 bg-white/[0.03] p-6">
        {account ? (
          <>
            <p className="text-sm text-white/80">{account.email} — rôle actuel : <strong>{account.role}</strong> — statut : <strong>{account.status}</strong></p>
            <AssistantIaActions role={account.role} status={account.status} />
          </>
        ) : (
          <p className="text-sm text-white/60">Compte {ASSISTANT_IA_EMAIL} introuvable ou base indisponible.</p>
        )}
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded border border-white/10 p-6">
          <h2 className="text-xs uppercase tracking-[0.25em] text-[#c7a15a]">Autorisé, sous validation OWNER</h2>
          <ul className="mt-4 space-y-1 text-sm text-white/65">{ASSISTANT_IA_ALLOWED_PERMISSIONS.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
        <div className="rounded border border-white/10 p-6">
          <h2 className="text-xs uppercase tracking-[0.25em] text-red-300">Interdit, sans exception</h2>
          <ul className="mt-4 space-y-1 text-sm text-white/65">{ASSISTANT_IA_FORBIDDEN_PERMISSIONS.map((p) => <li key={p}>{p}</li>)}</ul>
          <p className="mt-4 text-sm text-white/50">Plus : promotion, permissions/rôles/sécurité/authentification, suppression définitive, publication sans autorisation OWNER, secrets.</p>
        </div>
      </div>
      <h2 className="mt-10 text-xs uppercase tracking-[0.25em] text-[#c7a15a]">Journal d'audit</h2>
      {audit.length ? (
        <ul className="mt-4 space-y-2 text-sm text-white/65">
          {audit.map((entry) => (
            <li key={entry.id} className="rounded border border-white/10 px-4 py-2">
              {entry.createdAt.toLocaleString("fr-FR")} — {entry.action} — {entry.actorRole}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-white/50">Aucune action journalisée pour ce compte.</p>
      )}
    </section>
  );
}
