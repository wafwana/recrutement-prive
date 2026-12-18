import { NextResponse } from "next/server";
import { handleGetPreferences, handlePatchPreferences } from "@/lib/account/settings";
import { accountSettingsStore, getAccountSession } from "@/lib/account/settings-store";

export const dynamic = "force-dynamic";

function respond(result: { status: number; body: Record<string, unknown> }) {
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
}

/** Préférences de notification du seul utilisateur connecté (candidat/entreprise). */
export async function GET() {
  try {
    return respond(await handleGetPreferences(await getAccountSession(), accountSettingsStore));
  } catch {
    return NextResponse.json(
      { error: "Préférences momentanément indisponibles." },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function PATCH(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps JSON invalide." },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }
  try {
    return respond(
      await handlePatchPreferences(await getAccountSession(), input, accountSettingsStore),
    );
  } catch {
    return NextResponse.json(
      { error: "La mise à jour n'a pas pu être enregistrée. Réessayez." },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
