import Link from "next/link";

/**
 * Case de consentement explicite à l'inscription (jamais pré-cochée).
 * Aucune page CGU n'existe dans le dépôt : les liens visent les mentions
 * légales et la politique de confidentialité existantes. Le serveur revérifie
 * la case (voir lib/signup-verification.ts) et horodate l'acceptation.
 */
export function SignupConsentField({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 text-sm leading-6 text-white/60">
      <input
        name="consent"
        type="checkbox"
        required
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[#c7a15a]"
      />
      <span>
        J’accepte les{" "}
        <Link href="/mentions-legales" target="_blank" className="text-[#c7a15a] underline hover:text-white">
          mentions légales
        </Link>{" "}
        et la{" "}
        <Link href="/politique-confidentialite" target="_blank" className="text-[#c7a15a] underline hover:text-white">
          politique de confidentialité
        </Link>{" "}
        de Recrutement Privé, et je comprends que mon compte ne sera utilisable qu’après vérification de mon
        adresse e-mail. *
      </span>
    </label>
  );
}

export function SignupVerificationNotice({ message }: { message: string }) {
  return (
    <div className="mt-10 space-y-4">
      <p className="border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm leading-6 text-emerald-300">
        {message}
      </p>
      <p className="text-sm leading-6 text-white/50">
        Pensez à vérifier vos courriers indésirables. Lien expiré ou e-mail non reçu ?{" "}
        <Link href="/verification-email" className="text-[#c7a15a] underline hover:text-white">
          Renvoyer le lien de vérification
        </Link>
        .
      </p>
    </div>
  );
}
