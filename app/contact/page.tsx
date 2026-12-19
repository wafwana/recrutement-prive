import Link from "next/link";
import PublicLeadForm from "../components/PublicLeadForm";

export const metadata = { title: "Contact — Recrutement Privé" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ demande?: string }> }) {
  const { demande } = await searchParams;
  const defaultMessage = typeof demande === "string" ? demande.slice(0, 300) : "";
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-14 md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">← Recrutement Privé</Link>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/inscription/entreprise" className="border border-white/40 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:border-[#F97316] hover:text-[#F97316]">Compte entreprise →</Link>
          <Link href="/inscription" className="border border-white/40 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:border-[#F97316] hover:text-[#F97316]">Déposer mon CV →</Link>
          <Link href="/apport-affaires" className="border border-white/40 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:border-[#F97316] hover:text-[#F97316]">Apport d'affaires →</Link>
        </div>
        <div className="mt-8">
          <PublicLeadForm defaultMessage={defaultMessage} />
        </div>
      </div>
    </main>
  );
}
