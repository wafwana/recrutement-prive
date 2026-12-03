"use client";
import { useState } from "react";

type SourceType = "CANDIDATE" | "JOB";

function SourceEditor({sourceType,title,description,initialSources,environmentManaged,environmentName}:{
  sourceType:SourceType; title:string; description:string; initialSources:string[]; environmentManaged:boolean; environmentName:string;
}) {
  const [sources,setSources]=useState(initialSources);
  const [draft,setDraft]=useState("");
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  function addSource(){
    setMessage("");
    let normalized:string;
    try { const parsed=new URL(draft.trim()); if(parsed.protocol!=="https:") throw new Error("HTTPS obligatoire."); normalized=parsed.toString(); }
    catch { setMessage("Saisissez une URL HTTPS valide."); return; }
    if(sources.includes(normalized)){setMessage("Cette source est déjà présente.");return;}
    if(sources.length>=20){setMessage("La limite est de 20 sources par catégorie.");return;}
    setSources(current=>[...current,normalized]);setDraft("");
  }
  async function saveSources(){
    setSaving(true);setMessage("");
    try{
      const response=await fetch("/api/owner/sourcing/config",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sourceType,sources})});
      const payload=await response.json() as {sources?:string[];error?:string};
      if(!response.ok) throw new Error(payload.error||"Enregistrement impossible.");
      setSources(Array.isArray(payload.sources)?payload.sources:sources);
      setMessage("Configuration enregistrée et journalisée.");
    }catch(error){setMessage(error instanceof Error?error.message:"Enregistrement impossible.");}
    finally{setSaving(false);}
  }
  return <article className="border border-white/10 bg-[#111] p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl text-white">{title}</h2><span className="text-xs text-[#c7a15a]">{sources.length} active(s)</span></div>
    <p className="mt-3 text-xs leading-6 text-white/45">{description}</p>
    {environmentManaged&&<p className="mt-4 border border-[#c7a15a]/25 bg-[#c7a15a]/5 p-3 text-xs leading-5 text-[#e7d2a6]">Liste en lecture seule : elle est pilotée par la variable serveur {environmentName}.</p>}
    <div className="mt-5 space-y-2">
      {sources.map((source,index)=><div key={source} className="flex items-start gap-3 border border-white/10 bg-black/20 p-3">
        <p className="min-w-0 flex-1 break-all font-mono text-xs text-white/65">{source}</p>
        {!environmentManaged&&<button type="button" onClick={()=>setSources(current=>current.filter((_,itemIndex)=>itemIndex!==index))} className="shrink-0 border border-white/10 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-white/50 hover:border-[#F97316]/50 hover:text-[#F97316]" aria-label={`Retirer la source ${index+1}`}>Retirer</button>}
      </div>)}
      {sources.length===0&&<p className="border border-white/10 p-4 text-sm text-white/35">Aucune source enregistrée. La collecte externe est désactivée pour cette catégorie.</p>}
    </div>
    {!environmentManaged&&<>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <input type="url" value={draft} onChange={event=>setDraft(event.target.value)} placeholder="https://exemple.com/feed.json" aria-label={`Nouvelle source ${title}`} className="min-w-0 flex-1 border border-white/10 bg-black/30 px-3 py-3 text-xs text-white outline-none focus:border-[#c7a15a]"/>
        <button type="button" onClick={addSource} className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.14em] text-white/70 hover:border-[#c7a15a]/60 hover:text-[#c7a15a]">Ajouter</button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[10px] leading-5 text-white/35">HTTPS uniquement · contrôle anti-SSRF avant enregistrement et à chaque collecte · 20 sources maximum.</p>
        <button type="button" onClick={()=>void saveSources()} disabled={saving} className="border border-[#F97316]/60 bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.14em] text-[#F97316] disabled:opacity-40">{saving?"Enregistrement…":"Enregistrer"}</button>
      </div>
    </>}
    {message&&<p role="status" aria-live="polite" className="mt-4 border border-white/10 bg-white/[0.03] p-3 text-xs text-white/65">{message}</p>}
  </article>;
}

export default function SourcingSourcesManager({candidateSources,jobSources,candidateManagedByEnvironment,jobManagedByEnvironment}:{
  candidateSources:string[];jobSources:string[];candidateManagedByEnvironment:boolean;jobManagedByEnvironment:boolean;
}){
  return <div className="mt-10 grid gap-6 md:grid-cols-2">
    <SourceEditor sourceType="CANDIDATE" title="Sources candidats" description="Origines autorisées pour la détection de profils publics. Les coordonnées privées ne sont pas collectées par ce réglage." initialSources={candidateSources} environmentManaged={candidateManagedByEnvironment} environmentName="RP_GLOBAL_CANDIDATE_SOURCES"/>
    <SourceEditor sourceType="JOB" title="Sources offres" description="Flux HTTPS utilisés par le sourcing des offres et le sourcing entreprise. Les sources configurées sont parcourues selon les limites de collecte existantes." initialSources={jobSources} environmentManaged={jobManagedByEnvironment} environmentName="RP_GLOBAL_JOB_SOURCES"/>
  </div>;
}
