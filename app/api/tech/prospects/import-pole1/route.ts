import { NextResponse } from "next/server";
import { getTechActor, isTechActor } from "@/lib/tech/access";

export async function POST() {
  const actor = await getTechActor();
  if (!isTechActor(actor)) return actor;
  return NextResponse.json(
    { error: "Les importations inter-pôles sont désactivées. Les données historiques sont conservées." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
