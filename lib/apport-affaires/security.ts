import { NextResponse } from "next/server";
import { rateLimit } from "../security/rate-limit";
import type { Pole4Actor } from "./server";

// Sécurité globale finale Pôle 4, sans blocages successifs : corps JSON
// borné (64 Ko, type JSON) et limites généreuses par compte sur les
// écritures et l'assistant, réutilisant le limiteur du socle. L'antivirus
// existant reste le contrôle des fichiers ; aucun nouveau garde-fou métier.

export const POLE4_JSON_MAX_BYTES = 64 * 1024;

export async function readPole4Json(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) return null;
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > POLE4_JSON_MAX_BYTES) return null;
  const text = await request.text().catch(() => "");
  if (!text || new TextEncoder().encode(text).length > POLE4_JSON_MAX_BYTES) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

export function pole4RateGuard(actor: Pole4Actor, bucket: "write" | "assistant"): NextResponse | null {
  const limit = bucket === "assistant" ? 60 : 240;
  const result = rateLimit(`pole4:${bucket}:${actor.userId}`, limit, 60 * 60 * 1000);
  if (result.allowed) return null;
  return NextResponse.json(
    { error: "Trop de demandes, réessayez dans quelques minutes." },
    { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000))) } },
  );
}
