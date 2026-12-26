"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { registerCandidate } from "./actions";
import { PHONE_COUNTRIES } from "@/lib/phone-countries";
import { PASSWORD_REQUIREMENTS, validatePassword } from "@/lib/password-policy";
import { signIn } from "next-auth/react";

export default function InscriptionPage() {
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [cvSelected, setCvSelected] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [error]);

  const passwordVal = validatePassword(password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const pass = String(formData.get("password") ?? "");
    const cv = formData.get("cv");
    if (!(cv instanceof File) || cv.size === 0) {
      setError("CV manquant");
      return;
    }

    const val = validatePassword(pass);
    if (!val.isValid) {
      setError("Le mot de passe ne respecte pas toutes les règles de sécurité.");
      return;
    }

    setPending(true);
    setStatus("⏳ CV reçu : contrôle de sécurité et création du compte en cours, ne fermez pas cette page…");

    let result: Awaited<ReturnType<typeof registerCandidate>>;
    try {
      result = await registerCandidate(formData);
    } catch {
      setError("La création du compte a échoué. Vérifiez les informations et réessayez. Si le compte a peut-être déjà été créé, essayez d’abord de vous connecter.");
      setStatus(null);
      setPending(false);
      return;
    }

    if (!result.ok) {
      setError(result.error || "Impossible de créer le compte.");
      setStatus(null);
      setPending(false);
      return;
    }

    setStatus("warning" in result && result.warning ? `✅ ${result.warning}` : "✅ Compte créé. Connexion à votre espace candidat…");
    const email = String(formData.get("email") ?? "");
    let signInResult: Awaited<ReturnType<typeof signIn>>;
    try {
      signInResult = await signIn("credentials", {
      email,
      password: pass,
      redirect: false,
      callbackUrl: "/espace",
      });
    } catch {
      window.location.assign("/connexion?registered=true");
      return;
    }

    if (signInResult?.error) {
      window.location.assign("/connexion?registered=true");
    } else {
      window.location.assign(signInResult?.url ?? "/espace");
    }
  }

  return (
    <main className="min-h-screen bg-[#0b0b0b] px-5 py-16 text-white md:px-8 md:py-24">
      <div className="mx-auto max-w-xl border border-white/10 bg-[#111] p-8 md:p-12">
        <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Recrutement Privé</p>
        <h1 className="mt-5 font-serif text-4xl md:text-5xl">Créer un compte candidat.</h1>
        <p className="mt-5 text-sm leading-7 text-white/45">
          Inscrivez-vous pour déposer votre candidature et accéder à votre espace sécurisé.
        </p>

        <form className="mt-10 space-y-6" onSubmit={handleSubmit}>
          <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
            Nom complet / Prénom et Nom *
            <input
              name="name"
              type="text"
              required
              maxLength={100}
              placeholder="ex: Jean Dupont"
              className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"
            />
          </label>

          <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
            Adresse email *
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="ex: jean.dupont@exemple.com"
              className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
              Niveau d&apos;études *
              <select name="educationLevel" required defaultValue="" className="mt-2 w-full border border-white/10 bg-[#111] px-4 py-3 text-sm text-white outline-none">
                <option value="" disabled>Choisissez votre niveau</option>
                <option>Sans diplôme</option><option>CAP / BEP</option><option>Bac</option>
                <option>Bac+2</option><option>Bac+3 (Licence)</option><option>Bac+5 (Master)</option>
                <option>Doctorat</option><option>Formation professionnelle / certifiante</option>
              </select>
            </label>
            <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
              Domaine d&apos;études / formation — en quoi ? *
              <input name="educationField" type="text" required maxLength={120} placeholder="ex: ressources humaines, commerce, informatique" className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none" />
            </label>
          </div>
          <p className="text-xs leading-6 text-white/45">Diplôme scolaire non obligatoire. Attestation de formation obligatoire : vous pourrez la déposer dans votre espace candidat juste après l&apos;inscription.</p>

          <label className="block text-xs uppercase tracking-[0.18em] text-white/60">
            CV obligatoire *
            <input
              name="cv"
              type="file"
              accept=".pdf,.doc,.docx,.odt,.rtf,.txt,.xls,.xlsx,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.bmp,.tif,.tiff,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/plain,image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,image/bmp,image/tiff"
              required
              onChange={(event) => setCvSelected(Boolean(event.target.files?.[0]))}
              className="mt-2 block w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white file:mr-3 file:border-0 file:bg-[#c7a15a] file:px-3 file:py-2 file:text-xs file:text-black"
            />
            <span className="mt-2 block text-[10px] normal-case tracking-normal text-white/40">PDF, Word, texte ou photo/scan (JPG, PNG, HEIC…) — 10 Mo maximum. Votre compte sera créé uniquement après l’enregistrement effectif du CV.</span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
              Pays de résidence
              <input
                name="country"
                type="text"
                defaultValue="France"
                maxLength={120}
                placeholder="ex: France"
                className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"
              />
            </label>

            <div className="min-w-0">
              <span className="block text-xs uppercase tracking-[0.18em] text-white/40">Téléphone</span>
              <div className="mt-2 grid min-w-0 grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
                <select
                  name="phonePrefix"
                  defaultValue="+33"
                  aria-label="Préfixe téléphonique"
                  className="min-w-0 w-full border border-white/10 bg-[#111] px-2 py-3 text-xs text-white outline-none"
                >
                  {PHONE_COUNTRIES.map(([c, p]) => (
                    <option key={`${c}-${p}`} value={p}>
                      {p} · {c}
                    </option>
                  ))}
                </select>
                <input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="06 12 34 56 78"
                  aria-label="Numéro de téléphone sans préfixe"
                  className="min-w-0 w-full border border-white/10 bg-transparent px-3 py-3 text-sm text-white outline-none"
                />
              </div>
              <p className="mt-2 text-[10px] leading-5 text-white/35">
                Sélectionnez le préfixe puis saisissez le reste du numéro dans le champ à droite.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
              Mot de passe *
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Exemple : Recrutement@1"
                className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"
              />
            </label>

            <div className="mt-3 border border-white/5 bg-black/30 p-4 text-xs">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#c7a15a]">
                Exigences du mot de passe :
              </p>
              <ul className="space-y-1 text-white/60">
                {PASSWORD_REQUIREMENTS.map((req, idx) => {
                  let satisfied = false;
                  if (idx === 0) satisfied = password.length >= 8;
                  if (idx === 1) satisfied = /[A-Z]/.test(password);
                  if (idx === 2) satisfied = /[a-z]/.test(password);
                  if (idx === 3) satisfied = /[0-9]/.test(password);
                  if (idx === 4) satisfied = /[^A-Za-z0-9]/.test(password);

                  return (
                    <li key={req} className="flex items-center gap-2">
                      <span className={satisfied ? "text-emerald-400" : "text-white/30"}>
                        {satisfied ? "✓" : "○"}
                      </span>
                      <span className={satisfied ? "text-white/90" : "text-white/50"}>{req}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[11px] italic text-white/40">
                Exemple valide : <code className="text-[#c7a15a]">Recrutement@1</code>
              </p>
            </div>
          </div>

          {error ? (
            <p ref={errorRef} role="alert" className="border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          {status ? <p role="status" aria-live="polite" className="border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">{status}</p> : null}
          {!pending && (!cvSelected || !passwordVal.isValid) ? (
            <p className="text-xs leading-5 text-white/45">Pour activer le bouton : {!cvSelected ? "ajoutez votre CV (obligatoire)" : ""}{!cvSelected && !passwordVal.isValid ? " et " : ""}{!passwordVal.isValid ? "complétez le mot de passe selon les exigences ci-dessus" : ""}.</p>
          ) : null}
          <button
            disabled={pending || !passwordVal.isValid || !cvSelected}
            type="submit"
            className="w-full border border-[#c7a15a] px-5 py-4 text-[10px] uppercase tracking-[0.22em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Enregistrement du CV et création…" : "Créer mon compte"}
          </button>
        </form>

        <div className="mt-8 flex flex-col gap-3 text-[10px] uppercase tracking-[0.2em] text-white/35 sm:flex-row sm:justify-between">
          <Link href="/inscription/entreprise" className="text-[#c7a15a] hover:underline">
            Vous êtes une entreprise ? Créer un compte entreprise
          </Link>
          <Link href="/connexion" className="hover:text-white">
            Déjà inscrit ? Se connecter
          </Link>
        </div>
      </div>
    </main>
  );
}
