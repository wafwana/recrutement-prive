import test from "node:test";
import assert from "node:assert/strict";
import { callGeminiStructured, FREE_TIER_GEMINI_MODEL } from "../lib/ai/gemini";

const request = {
  userPrompt: "Summarize synthetic public information",
  jsonSchemaName: "summary",
  context: { classification: "MOCK_DATA" as const, isMockData: true },
  jsonSchema: { type: "object", properties: { summary: { type: "string" } }, required: ["summary"] },
};

test("Gemini Free Tier accepts only the documented free model", async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  const oldModel = process.env.GEMINI_MODEL;
  const oldFetch = globalThis.fetch;
  let calls = 0;
  process.env.GEMINI_API_KEY = "test-key";
  delete process.env.GEMINI_MODEL;
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls += 1;
    assert.match(String(url), new RegExp(FREE_TIER_GEMINI_MODEL));
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ summary: "ok" }) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const result = await callGeminiStructured<{ summary: string }>(request);
    assert.deepEqual(result, { summary: "ok" });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = oldModel;
  }
});

test("Gemini ignores a paid-tier GEMINI_MODEL override and stays on the Free Tier model", async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  const oldModel = process.env.GEMINI_MODEL;
  const oldFetch = globalThis.fetch;
  let calls = 0;
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "gemini-4-argon";
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls += 1;
    assert.match(String(url), new RegExp(FREE_TIER_GEMINI_MODEL));
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ summary: "ok" }) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const result = await callGeminiStructured<{ summary: string }>(request);
    assert.deepEqual(result, { summary: "ok" });
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = oldModel;
  }
});

test("Gemini refuses a paid-tier per-request model override before network", async () => {
  const oldKey = process.env.GEMINI_API_KEY;
  const oldModel = process.env.GEMINI_MODEL;
  const oldFetch = globalThis.fetch;
  let calls = 0;
  process.env.GEMINI_API_KEY = "test-key";
  delete process.env.GEMINI_MODEL;
  globalThis.fetch = (async () => { calls += 1; return new Response("{}", { status: 200 }); }) as typeof fetch;
  try {
    const result = await callGeminiStructured({ ...request, modelOverride: "gemini-4-argon" });
    assert.equal(result, null);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = oldModel;
  }
});
