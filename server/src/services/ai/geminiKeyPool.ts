import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60_000;
const QUOTA_ERROR_COOLDOWN_MS = 15 * 60_000;

class GeminiKeyPool {
  private keys: string[] = [];
  private nextIndex = 0;
  private cooldownUntil = new Map<string, number>();

  constructor() {
    this.reloadKeys();
  }

  public reloadKeys(): void {
    const collected: string[] = [];

    const addFromString = (raw?: string) => {
      if (!raw) return;
      for (const part of raw.split(",")) {
        const trimmed = part.trim();
        if (trimmed && !trimmed.startsWith("mock") && !collected.includes(trimmed)) {
          collected.push(trimmed);
        }
      }
    };

    // 1. Comma-separated GEMINI_API_KEYS and/or GEMINI_API_KEY
    addFromString(env.GEMINI_API_KEYS);
    addFromString(env.GEMINI_API_KEY);

    // 2. Numbered env vars: GEMINI_API_KEY_1, GEMINI_API_KEY_2, ...
    const numberedKeys = Object.keys(process.env)
      .filter((k) => /^GEMINI_API_KEY_\d+$/.test(k))
      .sort((a, b) => Number(a.split("_").pop()) - Number(b.split("_").pop()));
    for (const envName of numberedKeys) {
      addFromString(process.env[envName]);
    }

    this.keys = collected;
    if (this.nextIndex >= this.keys.length) {
      this.nextIndex = 0;
    }
  }

  public hasKeys(): boolean {
    return this.keys.length > 0;
  }

  public keyCount(): number {
    return this.keys.length;
  }

  private pickOrderedCandidates(): string[] {
    if (this.keys.length === 0) return [];

    const now = Date.now();
    const rotated: string[] = [];
    for (let i = 0; i < this.keys.length; i++) {
      const idx = (this.nextIndex + i) % this.keys.length;
      rotated.push(this.keys[idx]!);
    }

    // Advance round-robin pointer for the next request
    this.nextIndex = (this.nextIndex + 1) % this.keys.length;

    const available = rotated.filter((k) => (this.cooldownUntil.get(k) ?? 0) <= now);
    // If every key is currently cooling down, still try them in round-robin order
    return available.length > 0 ? available : rotated;
  }

  private markCooldown(key: string, status: number): void {
    const duration = status === 403 ? QUOTA_ERROR_COOLDOWN_MS : DEFAULT_RATE_LIMIT_COOLDOWN_MS;
    this.cooldownUntil.set(key, Date.now() + duration);
  }

  public async generateContent(model: string, payload: unknown): Promise<Response | null> {
    const candidates = this.pickOrderedCandidates();
    if (candidates.length === 0) return null;

    let lastResponse: Response | null = null;

    for (let i = 0; i < candidates.length; i++) {
      const apiKey = candidates[i]!;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          return response;
        }

        lastResponse = response;

        // Fail over to next key on rate limit (429), quota/auth exhaustion (403), or transient overload (503)
        if (response.status === 429 || response.status === 403 || response.status === 503) {
          this.markCooldown(apiKey, response.status);
          logger.warn(
            { status: response.status, attempt: i + 1, totalKeys: candidates.length, model },
            "Gemini key rate-limited or exhausted; failing over to next round-robin key"
          );
          continue;
        }

        // Non-retryable client error (e.g. 400 Bad Request) — don't burn remaining keys
        return response;
      } catch (err: any) {
        logger.warn(
          { err: err?.message, attempt: i + 1, totalKeys: candidates.length, model },
          "Gemini network error on key; trying next round-robin key"
        );
      }
    }

    return lastResponse;
  }
}

export const geminiKeyPool = new GeminiKeyPool();
