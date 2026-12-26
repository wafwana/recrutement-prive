"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function MarkAlertReadButton({ id, label }: { id?: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <button type="button" disabled={busy || done}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/owner/alertes-ines", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(id ? { id } : {}),
        }).catch(() => null);
        setBusy(false);
        if (res?.ok) { setDone(true); router.refresh(); }
      }}
      className="inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 hover:border-[#c7a15a] hover:text-white disabled:opacity-50">
      {busy ? "En cours…" : done ? "✅ Lu" : label}
    </button>
  );
}
