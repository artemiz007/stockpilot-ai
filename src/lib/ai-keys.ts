/**
 * Keys for the AI assistant (inventory, support and label scanning).
 *
 * OPENAI_API_KEY does the work. OPENAI_API_KEY_2 (and _3) are backups: the code
 * tries the next key only when the current key is rejected (401/403) or out of
 * quota (429). Gemini counts quota per Google Cloud project, so a backup key in
 * the same project shares the quota. A key from a different project adds quota.
 */

const EXTRA_KEY_NAMES = ["OPENAI_API_KEY_2", "OPENAI_API_KEY_3"] as const;

export function aiKeys(): string[] {
  const keys = [process.env.OPENAI_API_KEY, ...EXTRA_KEY_NAMES.map((name) => process.env[name])]
    .map((key) => key?.trim())
    .filter((key): key is string => Boolean(key));
  return [...new Set(keys)];
}

export function aiConfigured(): boolean {
  return aiKeys().length > 0;
}

const FALLBACK_STATUS = new Set([401, 403, 429]);

/**
 * Send a POST to an OpenAI-compatible endpoint with the active key.
 * On 401/403/429 it retries the same request with the next configured key.
 * Other errors are returned as they are.
 */
export async function aiFetch(url: string, body: unknown): Promise<Response> {
  const keys = aiKeys();
  if (keys.length === 0) throw new Error("AI assistant is not configured");

  for (let i = 0; i < keys.length; i += 1) {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${keys[i]}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok || i === keys.length - 1 || !FALLBACK_STATUS.has(res.status)) return res;
    // One short line in the server log. The admin can see that the working key
    // is blocked or out of quota before all keys fail. No key value is written.
    const reason = res.status === 429 ? "out of quota" : "blocked";
    console.warn(`[ai] key ${i + 1} ${reason} (HTTP ${res.status}); retrying with key ${i + 2}.`);
    await res.text().catch(() => {});
  }

  throw new Error("AI request failed");
}
