"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// Parcours novice, mots simples : un seul bouton principal par candidat.
// Clic 1 : voir exactement ce qui partira. Clic 2 : valider et envoyer.
export default function EnvoyerCandidatAnonymise(props: {
  offerId: string; candidateId: string; alias: string;
  objet: string; corps: string; destinataire: string | null; statutActuel?: string | null;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [resultat, setResultat] = useState<string | null>(null);
  const dejaEnvoye = props.statutActuel === "MAIL_ENVOYE_ATTENTE_REPONSE";

  async function envoyer() {
    setEnCours(true); setResultat(null);
    try {
      const res = await fetch(`/api/owner/offres-vivier/${props.offerId}/propositions/envoyer`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId: props.candidateId }),
      });
      const data = await res.json().catch(() => ({})) as { message?: string; error?: string };
      setResultat(data.message || data.error || "Réponse illisible : réessayez, rien n'a été envoyé deux fois.");
      router.refresh();
    } catch {
      setResultat("⚠️ Connexion interrompue : rien n'a été envoyé deux fois, réessayez avec le même bouton.");
    } finally { setEnCours(false); }
  }

  if (dejaEnvoye) return <p className="mt-3 bg-emerald-600/20 px-4 py-3 text-sm font-bold text-emerald-200">✅ Déjà envoyé — en attente de réponse, ne pas renvoyer.</p>;
  return (
    <div className="mt-3">
      {!ouvert ? (
        <button type="button" onClick={() => setOuvert(true)} className="inline-flex min-h-12 w-full items-center justify-center bg-emerald-600 px-5 py-3 text-base font-bold text-white">
          📨 Envoyer ce candidat anonymisé →
        </button>
      ) : (
        <div className="border-2 border-emerald-500/60 bg-black/30 p-4">
          <p className="text-sm font-bold text-white">Étape 4 sur 5 — Vérifiez, puis envoyez</p>
          <p className="mt-2 text-sm text-white/80">Destinataire : {props.destinataire || "contact officiel de l'entreprise manquant — la proposition sera enregistrée prête, sans envoi inventé"}</p>
          <p className="mt-2 text-sm text-white/80"><strong className="text-white">Objet :</strong> {props.objet}</p>
          <pre className="mt-3 whitespace-pre-wrap bg-black/40 p-3 text-sm leading-6 text-white/85">{props.corps}</pre>
          <p className="mt-2 text-sm text-white/60">L'identité du candidat n'apparaît nulle part dans ce mail.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={enCours} onClick={envoyer} className="inline-flex min-h-12 flex-1 items-center justify-center bg-emerald-600 px-5 py-3 text-base font-bold text-white disabled:opacity-60">
              {enCours ? "⏳ Envoi en cours…" : "✅ Valider et envoyer"}
            </button>
            <button type="button" disabled={enCours} onClick={() => setOuvert(false)} className="inline-flex min-h-12 items-center border border-white/30 px-5 py-3 text-sm font-semibold text-white">Annuler</button>
          </div>
        </div>
      )}
      {resultat ? <p role="status" className="mt-3 bg-emerald-600/20 px-4 py-3 text-sm font-bold text-emerald-100">{resultat}</p> : null}
    </div>
  );
}
