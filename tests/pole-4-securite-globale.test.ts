import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { POLE4_JSON_MAX_BYTES, pole4RateGuard, readPole4Json } from "../lib/apport-affaires/security";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const req = (body: string, type = "application/json") =>
  new Request("http://localhost/api/apport", { method: "POST", headers: { "content-type": type }, body });

test("corps JSON Pôle 4 borné : type, taille, syntaxe", async () => {
  assert.deepEqual(await readPole4Json(req('{"a":1}')), { a: 1 });
  assert.equal(await readPole4Json(req('{"a":1}', "text/plain")), null);
  assert.equal(await readPole4Json(req("{invalide")), null);
  assert.equal(await readPole4Json(req(JSON.stringify({ x: "y".repeat(POLE4_JSON_MAX_BYTES) }))), null);
});

test("limites généreuses par compte, 429 seulement au-delà", () => {
  const actor = { userId: `test-${Date.now()}`, role: "ENTREPRISE" };
  for (let i = 0; i < 60; i++) assert.equal(pole4RateGuard(actor, "assistant"), null);
  assert.equal(pole4RateGuard(actor, "assistant")?.status, 429);
  assert.equal(pole4RateGuard(actor, "write"), null);
});

test("toutes les routes Pôle 4 : JSON borné, garde écriture, acteur revérifié", () => {
  const dirs = ["app/api/apport", "app/api/owner/apport"];
  let routes = 0;
  for (const dir of dirs) {
    for (const entry of readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true }) as string[]) {
      if (!entry.endsWith("route.ts")) continue;
      routes++;
      const src = read(`${dir}/${entry}`);
      assert.doesNotMatch(src, /request\.json\(\)/, entry);
      assert.match(src, /getPole4Actor|requireOwnerActor/, entry);
      if (/export async function (POST|PATCH)/.test(src)) {
        // Documents : multipart borné par signature + antivirus, pas de JSON.
        if (entry.endsWith("documents/route.ts")) assert.match(src, /validateBusinessDocument/, entry);
        else assert.match(src, /readPole4Json\(request\)/, entry);
        assert.match(src, /pole4RateGuard\(actor,/, entry);
      }
      if (dir.includes("owner")) assert.match(src, /requireOwnerActor/, entry);
    }
  }
  assert.equal(routes, 16);
});

test("interface : pôles 1-2-3-4 dans l'ordre, 1 et 4 mis en avant à égalité", () => {
  const home = read("app/page.tsx");
  const order = ["#pole-1", "#pole-2", "#pole-3", "/apport-affaires"].map((a) => home.indexOf(`href="${a}"`));
  assert.ok(order.every((i) => i >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  for (const id of ["pole-1", "pole-4"]) {
    assert.match(home, new RegExp(`id="${id}" className="group flex flex-col border-2 border-\\[#F97316\\] bg-\\[#081625\\]`));
  }
  assert.match(home, /aria-label="Les quatre pôles"/);
});
