import { describe, expect, it, afterEach } from "bun:test";
import { env } from "../config/env.js";
import { geminiKeyPool } from "../services/ai/geminiKeyPool.js";

describe("GeminiKeyPool Round-Robin & Failover", () => {
  const originalFetch = globalThis.fetch;
  const originalKey = env.GEMINI_API_KEY;
  const originalKeys = env.GEMINI_API_KEYS;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.GEMINI_API_KEY = originalKey;
    env.GEMINI_API_KEYS = originalKeys;
    delete process.env.GEMINI_API_KEY_1;
    delete process.env.GEMINI_API_KEY_2;
    geminiKeyPool.reloadKeys();
  });

  it("rotates across multiple keys in round-robin order and fails over on 429", async () => {
    env.GEMINI_API_KEY = "";
    env.GEMINI_API_KEYS = "key-alpha, key-beta, key-gamma";
    geminiKeyPool.reloadKeys();

    expect(geminiKeyPool.keyCount()).toBe(3);

    const calledKeys: string[] = [];
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      const key = new URL(url).searchParams.get("key") || "";
      calledKeys.push(key);

      if (key === "key-alpha") {
        return new Response(JSON.stringify({ error: { message: "Rate limit" } }), { status: 429 });
      }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }), {
        status: 200,
      });
    }) as typeof fetch;

    // 1st call starts at key-alpha -> gets 429 -> immediately fails over to key-beta
    const res1 = await geminiKeyPool.generateContent("gemini-3.5-flash-lite", { contents: [] });
    expect(res1?.status).toBe(200);
    expect(calledKeys).toEqual(["key-alpha", "key-beta"]);

    // 2nd call advances round-robin to key-beta -> succeeds with key-beta
    const res2 = await geminiKeyPool.generateContent("gemini-3.5-flash-lite", { contents: [] });
    expect(res2?.status).toBe(200);
    expect(calledKeys).toEqual(["key-alpha", "key-beta", "key-beta"]);

    // 3rd call advances round-robin to key-gamma -> succeeds with key-gamma
    const res3 = await geminiKeyPool.generateContent("gemini-3.5-flash-lite", { contents: [] });
    expect(res3?.status).toBe(200);
    expect(calledKeys).toEqual(["key-alpha", "key-beta", "key-beta", "key-gamma"]);
  });

  it("loads numbered GEMINI_API_KEY_1 / GEMINI_API_KEY_2 env vars without duplicates", () => {
    env.GEMINI_API_KEY = "key-one";
    env.GEMINI_API_KEYS = undefined;
    process.env.GEMINI_API_KEY_1 = "key-one";
    process.env.GEMINI_API_KEY_2 = "key-two";
    geminiKeyPool.reloadKeys();

    expect(geminiKeyPool.keyCount()).toBe(2);
  });
});
