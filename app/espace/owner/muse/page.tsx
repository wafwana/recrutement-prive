import { redirect } from "next/navigation";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export default async function OwnerMuseGatewayPage() {
  const session = await auth();
  if (session?.user?.role !== "OWNER") redirect("/espace");

  const configuredUrl = process.env.MUSE_APP_URL?.trim();
  if (!configuredUrl) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16 text-white">
        <h1 className="text-2xl font-semibold">Muse · Assistant OWNER</h1>
        <p className="mt-4 text-white/75">
          La passerelle est réservée à l’OWNER. L’adresse de l’application Muse doit être configurée
          dans la variable serveur MUSE_APP_URL pour activer l’ouverture sécurisée.
        </p>
      </main>
    );
  }

  let target: URL;
  try {
    target = new URL(configuredUrl);
  } catch {
    throw new Error("MUSE_APP_URL must be a valid HTTPS URL.");
  }
  if (target.protocol !== "https:") {
    throw new Error("MUSE_APP_URL must use HTTPS.");
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-white">
      <h1 className="text-2xl font-semibold">Muse · Assistant OWNER</h1>
      <p className="mt-3 text-white/70">Accès privé réservé à l’OWNER.</p>
      <a
        href={target.toString()}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-flex min-h-11 items-center rounded-md border border-[#c7a15a]/60 bg-[#c7a15a]/10 px-5 py-3 font-semibold text-[#f1ce8b] hover:bg-[#c7a15a]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
      >
        Ouvrir Muse
      </a>
    </main>
  );
}
