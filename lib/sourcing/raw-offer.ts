import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { executeAiStructuredTask, getActiveAiProvider } from "@/lib/ai/client";
import { lookupCompanyBySiret } from "@/lib/company/public-registry";
import { sendEmail } from "@/lib/email/service";
import type { Prisma } from "@prisma/client";

export type RawOfferAnalysis = {
  title:string; companyName:string|null; companySiret:string|null; country:string|null; city:string|null;
  location:string|null; skills:string[]; experienceYears:number|null; language:string|null; missionType:string|null;
  categoryCode:string|null; subCategoryCode:string|null; summary:string; companyActivitySummary:string;
  companyNeedSummary:string; difficultRoles:{title:string;skills:string[];why:string;basis:"OFFER_FACT"|"COMPANY_HYPOTHESIS"}[];
  contactEmail:string|null; website:string|null; inPlatformScope:boolean; scopeReason:string; confidence:number;
  outreachSubject:string; outreachBody:string;
};

export function preserveSentRawOfferOutreach(
  existing: {
    analysis: Prisma.JsonValue | null;
    outreachStatus?: string | null;
    outreachRecipient?: string | null;
    outreachSubject?: string | null;
    outreachBody?: string | null;
    outreachSentAt?: Date | null;
    outreachMessageId?: string | null;
  } | null,
  prepared: { recipient: string | null; subject: string; body: string; status: string; sentAt: null; messageId: null },
) {
  const analysis = existing?.analysis;
  const previous = analysis && typeof analysis === "object" && !Array.isArray(analysis)
    ? analysis.outreach
    : null;
  if (previous && typeof previous === "object" && !Array.isArray(previous)
    && (previous.status === "SENT" || previous.sentAt)) {
    return previous;
  }
  if (existing?.outreachStatus === "SENT" || existing?.outreachSentAt) {
    return {
      recipient: existing.outreachRecipient,
      subject: existing.outreachSubject,
      body: existing.outreachBody,
      status: existing.outreachStatus || "SENT",
      sentAt: existing.outreachSentAt,
      messageId: existing.outreachMessageId,
    };
  }
  return prepared;
}
const schema={type:"object",additionalProperties:false,properties:{
 title:{type:"string"},companyName:{type:["string","null"]},companySiret:{type:["string","null"]},
 country:{type:["string","null"]},city:{type:["string","null"]},location:{type:["string","null"]},
 skills:{type:"array",items:{type:"string"}},experienceYears:{type:["number","null"]},language:{type:["string","null"]},
 missionType:{type:["string","null"]},categoryCode:{type:["string","null"]},subCategoryCode:{type:["string","null"]},
 summary:{type:"string"},companyActivitySummary:{type:"string"},companyNeedSummary:{type:"string"},
 difficultRoles:{type:"array",items:{type:"object",additionalProperties:false,properties:{
   title:{type:"string"},skills:{type:"array",items:{type:"string"}},why:{type:"string"},
   basis:{type:"string",enum:["OFFER_FACT","COMPANY_HYPOTHESIS"]}},required:["title","skills","why","basis"]}},
 contactEmail:{type:["string","null"]},website:{type:["string","null"]},inPlatformScope:{type:"boolean"},
 scopeReason:{type:"string"},confidence:{type:"number"},outreachSubject:{type:"string"},outreachBody:{type:"string"}
},required:["title","companyName","companySiret","country","city","location","skills","experienceYears","language",
"missionType","categoryCode","subCategoryCode","summary","companyActivitySummary","companyNeedSummary","difficultRoles",
"contactEmail","website","inPlatformScope","scopeReason","confidence","outreachSubject","outreachBody"]} as const;

const clean=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():null;
const strings=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==="string").map(x=>x.trim()).filter(Boolean))]:[];
const email=(v:string|null)=>v&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&!/^(no-reply|noreply|donotreply|do-not-reply)@/i.test(v)?v.toLowerCase():null;
const siret=(v:string|null)=>{const d=v?.replace(/\D/g,"")||"";return /^\d{14}$/.test(d)?d:null;};

function htmlText(v:string){return v.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi," ")
 .replace(/<br\s*\/?\s*>/gi,"\n").replace(/<\/p\s*>|<\/div\s*>/gi,"\n").replace(/<[^>]+>/g," ")
 .replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;/gi,"'")
 .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/[ \t]+/g," ").replace(/\n\s+/g,"\n").replace(/\n{3,}/g,"\n\n").trim();}

function safeUrl(raw:string){let u:URL;try{u=new URL(raw)}catch{throw new Error("URL d'offre invalide.")} if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw new Error("URL d'offre non autorisée.");
 const h=u.hostname.toLowerCase(); if(h==="localhost"||h.endsWith(".local")||h==="0.0.0.0")throw new Error("URL locale refusée.");
 if(isIP(h)){const p=h.split(".").map(Number);const privateV4=h.startsWith("10.")||h.startsWith("127.")||h.startsWith("169.254.")||h.startsWith("192.168.")||(p[0]===172&&p[1]>=16&&p[1]<=31);if(privateV4||h==="::1")throw new Error("Adresse privée refusée.");} return u;}

export type ExtractedOfferDocument={text:string;title:string|null;companyName:string|null;city:string|null;country:string|null;sourceUrl:string|null};
function jobPostingFrom(value:unknown):Record<string,unknown>|null{
 if(Array.isArray(value)){for(const v of value){const f=jobPostingFrom(v);if(f)return f;}return null;}
 if(!value||typeof value!=="object")return null;const o=value as Record<string,unknown>;
 if(o["@type"]==="JobPosting")return o;
 if(Array.isArray(o["@graph"]))return jobPostingFrom(o["@graph"]);
 return null;
}
export function extractOfferDocument(raw:string):ExtractedOfferDocument{
 const input=raw.slice(0,2000000);let posting:Record<string,unknown>|null=null;
 const trimmed=input.trim();
 if(trimmed.startsWith("{")||trimmed.startsWith("[")){try{posting=jobPostingFrom(JSON.parse(trimmed));}catch{}}
 if(!posting){for(const m of input.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{posting=jobPostingFrom(JSON.parse(m[1]));}catch{}if(posting)break;}}
 if(posting){
  const org=(posting.hiringOrganization&&typeof posting.hiringOrganization==="object")?posting.hiringOrganization as Record<string,unknown>:{};
  const loc=(posting.jobLocation&&typeof posting.jobLocation==="object")?posting.jobLocation as Record<string,unknown>:{};
  const addr=(loc.address&&typeof loc.address==="object")?loc.address as Record<string,unknown>:{};
  const sal=(posting.baseSalary&&typeof posting.baseSalary==="object")?posting.baseSalary as Record<string,unknown>:{};
  const salVal=(sal.value&&typeof sal.value==="object")?sal.value as Record<string,unknown>:{};
  const title=clean(posting.title),companyName=clean(org.name),city=clean(addr.addressLocality),country=clean(addr.addressCountry);
  const salary=[salVal.minValue,salVal.maxValue].filter((x)=>typeof x==="number").join(" à ");
  const header=[title?`Titre : ${title}`:"",companyName?`Entreprise : ${companyName}`:"",[city,country].filter(Boolean).length?`Lieu : ${[city,country].filter(Boolean).join(", ")}`:"",
   Array.isArray(posting.employmentType)?`Contrat : ${posting.employmentType.join(", ")}`:clean(posting.employmentType)?`Contrat : ${clean(posting.employmentType)}`:"",
   salary?`Salaire : ${salary} ${clean(sal.currency)||""} ${clean(salVal.unitText)||""}`.trim():"",
   clean(posting.datePosted)?`Date de publication : ${clean(posting.datePosted)}`:""].filter(Boolean).join("\n");
  const description=typeof posting.description==="string"?htmlText(posting.description):"";
  return{text:`${header}\n\n${description}`.trim().slice(0,30000),title,companyName,city,country,sourceUrl:clean(posting.url)};
 }
 const titleMatch=input.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
 const title=titleMatch?htmlText(titleMatch[1]).replace(/\s*[-|]\s*(Indeed\.com|Indeed)\s*$/i,"").trim()||null:null;
 // Ne jamais tronquer le HTML brut avant extraction : sur une page Indeed
 // sauvegardée, l'offre commence après ~200 000 caractères de CSS/scripts.
 return{text:htmlText(input).slice(0,30000),title,companyName:null,city:null,country:null,sourceUrl:null};
}
function deterministicAnalysis(input:{rawText:string;source:{title?:string|null;companyName?:string|null;country?:string|null;city?:string|null;sourceUrl?:string|null}}):RawOfferAnalysis{
 const field=(label:string)=>{const m=input.rawText.match(new RegExp(`^${label} : (.+)$`,"mi"));return m?m[1].trim():null;};
 const title=clean(input.source.title)||field("Titre")||input.rawText.split("\n").map((x)=>x.trim()).find(Boolean)?.slice(0,160)||"Offre à qualifier";
 const companyName=clean(input.source.companyName)||field("Entreprise");
 const lieu=field("Lieu");
 return{title,companyName,companySiret:null,country:clean(input.source.country),city:clean(input.source.city),
 location:lieu||[input.source.city,input.source.country].filter(Boolean).join(", ")||null,skills:[],experienceYears:null,language:null,
 missionType:field("Contrat"),categoryCode:null,subCategoryCode:null,summary:input.rawText.slice(0,1000),
 companyActivitySummary:"",companyNeedSummary:"",difficultRoles:[],contactEmail:extractEmailFromText(input.rawText),website:null,
 inPlatformScope:Boolean(companyName),scopeReason:companyName?"Offre rentrée manuellement par l'OWNER, extraction déterministe sans fournisseur IA.":"Entreprise non identifiée dans le document fourni.",
 confidence:companyName?0.6:0.3,outreachSubject:"Recrutement — échange sur votre besoin",
 outreachBody:companyName?`Bonjour,\n\nNous avons pris connaissance de votre besoin pour le poste ${title}. Recrutement Privé peut vous accompagner dans cette recherche, en toute discrétion et avec validation humaine.\n\nSeriez-vous ouvert à un bref échange ?`:""};
}
export async function fetchPublicOfferUrl(raw:string){const u=safeUrl(raw);const r=await fetch(u,{redirect:"follow",cache:"no-store",headers:{accept:"text/html,text/plain,application/xhtml+xml","user-agent":"Recrutement-Prive/1.0 (+https://recrutement-prive.com)"},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error(`Impossible de lire l'offre (HTTP ${r.status}).`);const ct=r.headers.get("content-type")||"";if(!/text\/(html|plain)|application\/xhtml\+xml/i.test(ct))throw new Error("Source non textuelle.");
 const text=extractOfferDocument(await r.text()).text;if(text.length<80)throw new Error("Contenu d'offre insuffisant.");return{url:r.url,text};}

export async function analyzeRawOffer(input:{rawText:string;source:{title?:string|null;companyName?:string|null;country?:string|null;city?:string|null;sourceUrl?:string|null};taxonomy:{code:string;name:string;parentCode?:string|null}[]}):Promise<RawOfferAnalysis|null>{
 if(!getActiveAiProvider())return deterministicAnalysis(input);
 const taxonomy=input.taxonomy.map(x=>`${x.code} — ${x.name}${x.parentCode?` (parent: ${x.parentCode})`:""}`).join("\n");
 const promptText=`Analyse cette offre brute pour Recrutement Privé, sans inventer de faits.
Structure le poste, identifie l'entreprise seulement si elle est réellement mentionnée, extrait compétences/expérience/localisation/type de mission, classe avec la taxonomie fournie et résume le besoin.
Propose 3 à 4 postes potentiellement difficiles à recruter à partir des éléments disponibles. Tout poste non explicitement présent doit être marqué COMPANY_HYPOTHESIS et ne doit jamais être présenté comme un fait.
Prépare un premier email très court (maximum 140 mots), personnalisé, montrant que RP a compris le besoin; mentionne 1 à 3 compétences réelles et pourquoi elles comptent; indique que RP peut se positionner sur une recherche difficile, sans promettre de candidat ni de résultat.
Ne fabrique jamais email, site, salaire, compétence, activité, expérience ou donnée juridique. N'utilise aucun critère sensible.
Contexte: titre=${input.source.title||"(non précisé)"}; entreprise=${input.source.companyName||"(non précisée)"}; pays=${input.source.country||"(non précisé)"}; ville=${input.source.city||"(non précisée)"}; URL=${input.source.sourceUrl||"(non précisée)"}.
OFFRE:
${input.rawText.slice(0,30000)}
TAXONOMIE:
${taxonomy||"(aucune)"}`;

 const res=await executeAiStructuredTask<RawOfferAnalysis>({
   userPrompt: promptText,
   jsonSchemaName: "raw_offer_analysis",
   jsonSchema: schema as unknown as Record<string, unknown>,
   context: { classification: "PUBLIC_OFFER" },
   modelOverride: process.env.OPENAI_JOB_MODEL,
   geminiAllowedFields: {
     title: input.source.title,
     location: [input.source.city, input.source.country].filter(Boolean).join(", ") || null,
     descriptionSummary: input.rawText.slice(0, 1000),
   },
 });

 if(!res.data)return deterministicAnalysis(input);const p=res.data;
 return {title:clean(p.title)||input.source.title||"Offre à qualifier",companyName:clean(p.companyName)||clean(input.source.companyName),
 companySiret:siret(clean(p.companySiret)),country:clean(p.country)||clean(input.source.country),city:clean(p.city)||clean(input.source.city),
 location:clean(p.location),skills:strings(p.skills).slice(0,30),experienceYears:typeof p.experienceYears==="number"&&Number.isFinite(p.experienceYears)?Math.max(0,Math.min(60,Math.round(p.experienceYears))):null,
 language:clean(p.language),missionType:clean(p.missionType),categoryCode:clean(p.categoryCode),subCategoryCode:clean(p.subCategoryCode),
 summary:clean(p.summary)||"",companyActivitySummary:clean(p.companyActivitySummary)||"",companyNeedSummary:clean(p.companyNeedSummary)||"",
 difficultRoles:Array.isArray(p.difficultRoles)?p.difficultRoles.slice(0,4).map(x=>({title:clean(x.title)||"Poste à préciser",skills:strings(x.skills).slice(0,8),why:clean(x.why)||"",basis:x.basis==="OFFER_FACT"?"OFFER_FACT" as const:"COMPANY_HYPOTHESIS" as const})):[],
 contactEmail:email(clean(p.contactEmail)),website:clean(p.website),inPlatformScope:p.inPlatformScope===true,scopeReason:clean(p.scopeReason)||"",
 confidence:typeof p.confidence==="number"&&Number.isFinite(p.confidence)?Math.max(0,Math.min(1,p.confidence)):0,
 outreachSubject:clean(p.outreachSubject)||"Recrutement — échange sur votre besoin",outreachBody:clean(p.outreachBody)||""};}

export function extractEmailFromText(v:string){const found=v.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[];return found.map(x=>email(x)).find(Boolean)||null;}
export function sourceFingerprint(v:{sourceUrl?:string|null;rawText:string}){return createHash("sha256").update(`${v.sourceUrl||""}\n${v.rawText}`).digest("hex");}

export async function enrichCompanyFromAnalysis(a:RawOfferAnalysis){let pub=null;if(a.companySiret&&a.country?.toLowerCase().includes("fr")){try{pub=await lookupCompanyBySiret(a.companySiret)}catch{}}
 if(!a.companyName&&!a.companySiret)return null;return {name:pub?.name||a.companyName||"Entreprise à identifier",siret:pub?.siret||a.companySiret,siren:pub?.siren||null,
 legalForm:pub?.legalForm||null,apeCode:pub?.apeCode||null,address:pub?.address?[pub.address,pub.postalCode,pub.city].filter(Boolean).join(", "):null,
 country:pub?.country||a.country||null,website:pub?.website||a.website||null,sourceType:pub?.sourceType||"OFFER_SOURCE",sourceUrl:pub?.sourceUrl||null,
 sourceCollectedAt:pub?.collectedAt?new Date(pub.collectedAt):new Date(),contactEmail:a.contactEmail,contactEmailSourceUrl:a.contactEmail?(a.website||null):null};}

export async function sendRawOfferOutreach(v:{recipient:string;subject:string;body:string}){return sendEmail({to:v.recipient,subject:v.subject,html:`<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111;max-width:640px">${v.body.split("\n").map(x=>`<p>${x}</p>`).join("")}<p style="margin-top:24px;color:#666;font-size:12px">Recrutement Privé</p></div>`});}
