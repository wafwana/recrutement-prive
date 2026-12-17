export default function ConsultantAccessNotice({
  permission,
  what,
}: {
  permission: string;
  what: string;
}) {
  return (
    <div className="mt-10 border border-white/10 bg-[#111] p-6 text-sm leading-7 text-white/55 sm:p-8">
      <p className="font-serif text-xl text-white/85">
        Accès non accordé pour {what}.
      </p>
      <p className="mt-3 max-w-2xl">
        Votre compte consultant est bien reconnu, mais la permission{" "}
        <span className="text-[#e8cf9a]">{permission}</span> ne vous a pas été
        accordée par l&apos;OWNER. Par sécurité, aucune donnée n&apos;est
        chargée ni affichée. Demandez l&apos;activation de cette permission à
        l&apos;OWNER depuis la gouvernance des autorisations.
      </p>
    </div>
  );
}
