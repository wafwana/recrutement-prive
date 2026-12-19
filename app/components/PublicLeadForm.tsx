"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type Status = "idle" | "sending" | "sent" | "error";

export default function PublicLeadForm({ defaultMessage = "" }: { defaultMessage?: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError("");

    const form = event.currentTarget;
    const data = new FormData(form);
    const company = String(data.get("company") ?? "").trim();
    const requestType = String(data.get("requestType") ?? "Besoin de recrutement");
    const details = String(data.get("message") ?? "").trim();
    data.set("subject", requestType);
    data.set("message", [company ? `Entreprise : ${company}` : "", details].filter(Boolean).join("\n\n"));

    try {
      const response = await fetch("/api/contact", { method: "POST", body: data });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setError(result.error || "Votre demande n'a pas pu être envoyée. Réessayez ou écrivez-nous par email.");
        setStatus("error");
        return;
      }
      form.reset();
      setStatus("sent");
    } catch {
      setError("Connexion indisponible. Réessayez ou écrivez-nous par email.");
      setStatus("error");
    }
  }

  const fieldClass = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#F97316]";
  const labelClass = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";

  return (
    <section className="border border-white/10 bg-[#0b1725] p-6 md:p-9">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Parlons de votre besoin</p>
          <h2 className="mt-3 font-serif text-3xl text-white md:text-4xl">Un projet à concrétiser ?</h2>
          <p className="mt-4 text-sm leading-7 text-white/60">
            Décrivez votre besoin en recrutement, votre projet de plateforme, votre objectif de formation à l’IA ou votre opportunité d’affaires. Nous vous recontacterons pour qualifier votre demande et définir la prochaine étape.
          </p>
          <p className="mt-6 text-sm text-white/70">Réponse directe : <a className="text-[#F97316] underline" href="mailto:contact@recrutement-prive.com">contact@recrutement-prive.com</a></p>
        </div>

        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={labelClass}>Votre demande</span>
            <select name="requestType" required className={fieldClass} defaultValue="Besoin de recrutement">
              <option>Besoin de recrutement</option>
              <option>Recherche d'un profil rare / chasse de tête</option>
              <option>Partenariat entreprise</option>
              <option>Apport d’affaires / développement commercial</option>
              <option>Création de plateforme personnalisée</option>
              <option>Formation et accompagnement à l’IA</option>
              <option>Candidature</option>
              <option>Autre demande professionnelle</option>
            </select>
          </label>
          <label>
            <span className={labelClass}>Nom et prénom *</span>
            <input name="name" required maxLength={120} autoComplete="name" className={fieldClass} placeholder="Votre nom" />
          </label>
          <label>
            <span className={labelClass}>Email professionnel *</span>
            <input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} placeholder="vous@entreprise.com" />
          </label>
          <label>
            <span className={labelClass}>Entreprise</span>
            <input name="company" maxLength={160} autoComplete="organization" className={fieldClass} placeholder="Nom de l'entreprise" />
          </label>
          <label>
            <span className={labelClass}>Téléphone</span>
            <input name="phone" type="tel" maxLength={40} autoComplete="tel" className={fieldClass} placeholder="+33 ..." />
          </label>
          <label className="sm:col-span-2">
            <span className={labelClass}>Votre besoin *</span>
            <textarea name="message" required minLength={10} maxLength={4500} rows={5} className={fieldClass} defaultValue={defaultMessage} placeholder="Intitulé du poste, compétences recherchées, localisation, délai ou contexte de votre projet..." />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={status === "sending"} className="border border-[#F97316] bg-[#F97316] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#081625] transition hover:bg-transparent hover:text-[#F97316] disabled:cursor-wait disabled:opacity-60">
              {status === "sending" ? "Envoi en cours…" : "Envoyer ma demande →"}
            </button>
            <p className="mt-3 text-[11px] leading-5 text-white/40">Les informations transmises servent uniquement à traiter votre demande. Consultez notre <a href="/politique-confidentialite" className="underline hover:text-white">politique de confidentialité</a>.</p>
            {status === "sent" && <p role="status" className="mt-4 text-sm text-emerald-400">Votre demande a bien été envoyée. Merci, le cabinet reviendra vers vous.</p>}
            {status === "error" && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
          </div>
        </form>
      </div>
    </section>
  );
}
