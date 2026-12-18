import { NextResponse } from "next/server";
import { handleGetRgpdRequests, handlePostRgpdRequest } from "@/lib/account/settings";
import { accountSettingsStore, getAccountSession } from "@/lib/account/settings-store";

export const dynamic = "force-dynamic";

function respond(result: { status: number; body: Record<string, unknown> }) {
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
}

/** Demandes RGPD déjà enregistrées par l'utilisateur connecté uniquement. */
export async function GET() {
  try {
    return respond(await handleGetRgpdRequests(await getAccountSession(), accountSettingsStore));
  } catch {
    return NextResponse.json(
      { error: "Demandes momentanément indisponibles." },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

/**
 * Enregistre une demande d'export ou de suppression RGPD, tracée dans
 * l'audit et transmise à un traitement humain. Ne supprime ni n'exporte
 * jamais automatiquement le compte ou les données.
 */
export async function POST(request: Request) {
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
    return respond(await handlePostRgpdRequest(await getAccountSession(), input, accountSettingsStore));
  } catch {
    return NextResponse.json(
      { error: "La demande n'a pas pu être enregistrée. Réessayez." },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
