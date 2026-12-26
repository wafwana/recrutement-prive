import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { processOwnerRawOffer } from "./raw-actions";
import { createOwnerJob } from "./actions";
import RentrerOffreSubmit from "@/components/owner/RentrerOffreSubmit";

async function submitRaw(formData: FormData) {
 "use server";
 let result;
 try {
  result = await processOwnerRawOffer(formData);
 } catch (error) {
  const message = error instanceof Error ? error.message : "";
  if (/HTTP (401|403|429)/i.test(message)) {
   const sourceUrl = String(formData.get("sourceUrl") || "").trim();
   const query = new URLSearchParams({ sourceBlocked: "1", ...(sourceUrl ? { sourceUrl } : {}) });
   redirect(`/espace/owner/offres/nouvelle?${query.toString()}`);
  }
  const sourceUrl = String(formData.get("sourceUrl") || "").trim();
  const titleHint = String(formData.get("titleHint") || "").trim();
  const query = new URLSearchParams({ erreur: message.slice(0, 300) || "L'offre n'a pas pu être rentrée. Vérifiez l'URL, le texte ou le fichier, puis réessayez.", ...(sourceUrl ? { sourceUrl } : {}), ...(titleHint ? { titleHint } : {}) });
  redirect(`/espace/owner/offres/nouvelle?${query.toString()}`);
 }
 redirect(`/espace/owner/offres-vivier?offreRentree=1&offreId=${encodeURIComponent(result.externalJobId)}&titre=${encodeURIComponent(result.title)}#offre-${result.externalJobId}`);
}
async function submitManual(formData: FormData) {
 "use server";
 let result;
 try { result = await createOwnerJob(formData); } catch (error) {
  const message = error instanceof Error ? error.message : "";
  const query = new URLSearchParams({ erreurManuelle: message.slice(0, 300) || "L'offre manuelle n'a pas pu être enregistrée. Vérifiez l'entreprise et l'intitulé, puis réessayez.", companyId: String(formData.get("companyId") || ""), title: String(formData.get("title") || "") });
  redirect(`/espace/owner/offres/nouvelle?${query.toString()}#saisie-manuelle`);
 }
 redirect(`/espace/owner/offres/nouvelle?manuelle=1&titre=${encodeURIComponent(result.companyName ? `${String(formData.get("title") || "Offre")} — ${result.companyName}` : String(formData.get("title") || "Offre"))}#saisie-manuelle`);
}

export default async function NewOwnerJobPage({searchParams}:{searchParams:Promise<{externalJobId?:string;sourceUrl?:string;sourceBlocked?:string;erreur?:string;titleHint?:string;manuelle?:string;titre?:string;erreurManuelle?:string;companyId?:string;title?:string}>}) {
 const session=await auth();if(!session?.user?.id||session.user.role!=="OWNER")redirect("/connexion");
 const params=await searchParams;
 return <main className="mx-auto w-[min(1100px,calc(100%-40px))] py-12 md:py-20">
  <div className="flex flex-wrap items-center justify-between gap-4">
   <div><p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">OWNER · IA sourcing</p>
   <h1 className="mt-3 font-serif text-4xl">Rentrer une offre</h1>
   <p className="mt-3 max-w-3xl text-sm leading-7 text-white/50">Vous trouvez une offre, vous la donnez à Recrutement Privé. L'IA structure l'offre, identifie l'entreprise, enrichit les données publiques disponibles, classe le besoin, analyse les postes difficiles, lance le matching et prépare le premier contact.</p></div>
   <Link href="/espace/owner/offres-vivier" className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/55">Retour au vivier</Link>
  </div>
  {params.manuelle === "1" && <div role="status" className="mt-8 border border-emerald-500/40 bg-emerald-500/10 p-5 text-sm text-emerald-100"><p className="font-semibold">✅ Offre rentrée manuellement{params.titre ? ` : ${params.titre}` : ""}.</p><p className="mt-2 text-white/70">Elle est enregistrée et le matching a été lancé. <Link href="/espace/owner/offres-vivier" className="underline">Ouvrir le vivier des offres →</Link></p></div>}
  {params.erreurManuelle && <div role="alert" className="mt-8 border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-100"><p className="font-semibold">L'offre manuelle n'a pas été enregistrée.</p><p className="mt-2 text-white/70">{params.erreurManuelle}</p></div>}
  {params.erreur && <div role="alert" className="mt-8 border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-100"><p className="font-semibold">L'offre n'a pas été rentrée.</p><p className="mt-2 text-white/70">{params.erreur}</p></div>}
  {params.sourceBlocked === "1" && <div role="alert" className="mt-8 border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-100">
   <p className="font-semibold">Le site source bloque la lecture automatique de cette offre.</p>
   <p className="mt-2 text-white/70">L’URL a été conservée. Ouvre l’offre dans un autre onglet, puis colle son texte dans le champ ci-dessous ou importe son fichier PDF/Word. L’analyse, la qualification et le matching fonctionneront ensuite normalement. Aucun enregistrement partiel n’a été créé.</p>
  </div>}
  <form action={submitRaw} className="mt-10 grid gap-5 border border-[#F97316]/30 bg-[#111] p-7">
   {params.externalJobId&&<input type="hidden" name="externalJobId" value={params.externalJobId}/>}
   <div className="border border-[#F97316]/20 bg-[#F97316]/5 p-5"><p className="text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Chaîne automatique</p>
   <p className="mt-3 text-sm leading-6 text-white/65">Offre brute → analyse IA → entreprise → classification → postes difficiles → candidats compatibles → courrier personnalisé → contact, uniquement si une adresse exploitable existe et si l'envoi automatique est activé.</p></div>
   <label className="text-xs text-white/50">Intitulé du poste (optionnel, aide l'analyse)
    <input name="titleHint" defaultValue={params.titleHint||""} placeholder="ex: Responsable RH Sénior" className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"/>
   </label>
   <label className="text-xs text-white/50">URL de l'offre
    <input name="sourceUrl" defaultValue={params.sourceUrl||""} placeholder="https://..." className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"/>
   </label>
   <label className="text-xs text-white/50">Ou collez l'offre complète
    <textarea name="rawText" rows={14} maxLength={30000} placeholder="Collez ici le texte de l'offre. L'IA se charge du reste." className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"/>
   </label>
   <label className="text-xs text-white/50">Importer une offre depuis un fichier
    <input name="offerFile" type="file" accept=".pdf,.docx,.txt,.md,.html,.htm,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,text/html,application/json" className="mt-2 block w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white/60"/>
    <span className="mt-2 block text-[10px] text-white/30">PDF, Word (.docx), TXT, Markdown, HTML ou JSON · 10 Mo maximum. Le texte est extrait pour analyser l'offre ; le fichier original n'est pas conservé par cette action.</span>
   </label>
   <div className="flex items-center justify-between gap-4">
    <p className="text-[10px] uppercase tracking-[0.14em] text-white/30">OWNER · isolation · audit · vivier CV protégé</p>
    <RentrerOffreSubmit/>
   </div>
  </form>
  <details id="saisie-manuelle" open={Boolean(params.erreurManuelle || params.manuelle)} className="mt-8 border border-white/10 bg-[#111] p-6">
   <summary className="cursor-pointer text-[10px] uppercase tracking-[0.18em] text-white/45">Saisie manuelle classique</summary>
   <form action={submitManual} className="mt-6 grid gap-4">
    <input name="companyId" defaultValue={params.companyId||""} placeholder="ID entreprise existante" required className="border border-white/10 bg-transparent px-4 py-3 text-sm"/>
    <input name="title" defaultValue={params.title||""} placeholder="Intitulé du poste" required className="border border-white/10 bg-transparent px-4 py-3 text-sm"/>
    <textarea name="description" rows={8} placeholder="Contenu de l'offre" required className="border border-white/10 bg-transparent px-4 py-3 text-sm"/>
    <select name="status" defaultValue="DRAFT" className="border border-white/10 bg-[#111] px-4 py-3 text-sm"><option value="DRAFT">Brouillon</option><option value="OPEN">Ouverte</option><option value="PAUSED">En pause</option></select>
    <div className="justify-self-end"><RentrerOffreSubmit label="Enregistrer manuellement" pendingLabel="Enregistrement en cours… ne fermez pas cette page" pendingStatus="⏳ Offre reçue : enregistrement et matching en cours…"/></div>
   </form>
  </details>
 </main>;
}
