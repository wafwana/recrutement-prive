import Link from "next/link";

// Rebond rentable : aucun onglet en cul-de-sac, chaque état vide ou
// terminal propose l'action constructive suivante du pôle concerné.
export default function RentableNextStep({
  title,
  detail,
  href,
  label,
}: {
  title: string;
  detail: string;
  href: string;
  label: string;
}) {
  return (
    <div className="border border-[#c7a15a]/35 bg-[#c7a15a]/[0.04] p-6">
      <p className="font-serif text-xl text-white/85">{title}</p>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">{detail}</p>
      <Link
        href={href}
        className="mt-4 inline-block border border-[#c7a15a] px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black"
      >
        {label} →
      </Link>
    </div>
  );
}
