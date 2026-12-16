"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { resendEmailVerification, verifyEmailAddress } from "./actions";

export default function VerificationEmailPage() {
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  async function handleVerify() {
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await verifyEmailAddress(token);
    setPending(false);
    if (result.ok) {
      setMessage(result.message ?? null);
    } else {
      setError(result.error ?? null);
    }
  }

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const result = await resendEmailVerification(formData);
    setResendMessage(result.message);
  }

  return (
    <main className="min-h-screen bg-[#0b0b0b] px-5 py-16 text-white md:px-8 md:py-24">
      <div className="mx-auto max-w-xl border border-white/10 bg-[#111] p-8 md:p-12">
        <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Recrutement Privé</p>
        <h1 className="mt-5 font-serif text-4xl md:text-5xl">Vérifier votre adresse e-mail.</h1>
        <p className="mt-5 text-sm leading-7 text-white/45">
          Après votre inscription, nous vous avons envoyé un lien de vérification valable 24 heures.
          Votre compte ne peut pas être utilisé avant cette confirmation.
        </p>

        {token ? (
          <div className="mt-10 space-y-4">
            <button
              type="button"
              disabled={pending}
              onClick={handleVerify}
              className="w-full border border-[#c7a15a] px-5 py-4 text-[10px] uppercase tracking-[0.22em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Vérification…" : "Confirmer mon adresse e-mail"}
            </button>
            {message ? (
              <p className="border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">{message}</p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-red-300">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}

        <form className="mt-10 space-y-4 border-t border-white/10 pt-8" onSubmit={handleResend}>
          <p className="text-sm text-white/60">Vous n’avez pas reçu l’e-mail, ou le lien a expiré ?</p>
          <label className="block text-xs uppercase tracking-[0.18em] text-white/40">
            Adresse email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className="mt-2 w-full border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full border border-white/20 px-5 py-4 text-[10px] uppercase tracking-[0.22em] text-white/80 transition hover:border-[#c7a15a] hover:text-[#c7a15a]"
          >
            Renvoyer le lien de vérification
          </button>
          {resendMessage ? <p className="text-sm text-emerald-300">{resendMessage}</p> : null}
        </form>

        <div className="mt-8 text-[10px] uppercase tracking-[0.2em] text-white/35">
          <Link href="/connexion" className="hover:text-white">
            Déjà vérifié ? Se connecter
          </Link>
        </div>
      </div>
    </main>
  );
}
