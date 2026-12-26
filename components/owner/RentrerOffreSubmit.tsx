"use client";
import { useFormStatus } from "react-dom";
export default function RentrerOffreSubmit({label="Analyser et rentrer l'offre",pendingLabel="Analyse en cours… ne fermez pas cette page",pendingStatus="⏳ Offre reçue : extraction, entreprise, matching et dossier en cours…"}:{label?:string;pendingLabel?:string;pendingStatus?:string}){
 const {pending}=useFormStatus();
 return <span className="flex flex-col items-end gap-2">
  <button type="submit" disabled={pending} aria-busy={pending} className="border border-[#c7a15a] px-6 py-3 text-[10px] uppercase tracking-[0.2em] text-[#c7a15a] disabled:cursor-wait disabled:opacity-60">
   {pending?pendingLabel:label}
  </button>
  <span role="status" aria-live="polite" className="text-[11px] text-white/60">{pending?pendingStatus:""}</span>
 </span>;
}
