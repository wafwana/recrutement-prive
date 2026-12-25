"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MarkReadButton({ id, label }: { id?: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/owner/nouvelles-inscriptions", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(id ? { id } : {}),
        }).catch(() => undefined);
        router.refresh();
      }}
      className="inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 hover:border-[#c7a15a] hover:text-white disabled:opacity-50">
      {label}
    </button>
  );
}
