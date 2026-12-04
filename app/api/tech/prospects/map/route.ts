import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Cette carte appartient au Pôle 1. Utilisez l’espace de recrutement autorisé." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
