import Anthropic from "@anthropic-ai/sdk";

// Model IDs. financial-pain-dashboard uses claude-sonnet-4-20250514 in
// production; we use Sonnet 4.5 for the strategic steps (audience parsing,
// topic extraction, persona generation, synthesis) and Haiku 4.5 for the
// high-volume interview calls.
export const SONNET = "claude-sonnet-4-5-20250929";
export const HAIKU = "claude-haiku-4-5-20251001";

let cachedClient: Anthropic | null = null;

export function claude(): Anthropic {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  cachedClient = new Anthropic({ apiKey });
  return cachedClient;
}

/**
 * Strip a leading ```json or ``` fence and trailing ``` so JSON.parse works on
 * Claude's text output even when it adds markdown despite the prompt.
 */
export function stripCodeFence(text: string): string {
  let t = text.trim();
  if (t.startsWith("```")) {
    const firstNewline = t.indexOf("\n");
    t = firstNewline >= 0 ? t.slice(firstNewline + 1) : t.slice(3);
    if (t.endsWith("```")) t = t.slice(0, -3);
  }
  return t.trim();
}

/**
 * Call Claude expecting a JSON response. Single retry on JSON-parse failure
 * (asks the model to fix the JSON). Returns the parsed object.
 */
export async function callClaudeJson<T>({
  model,
  system,
  user,
  maxTokens = 2048,
}: {
  model: string;
  system: string;
  user: string;
  maxTokens?: number;
}): Promise<T> {
  const c = claude();
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: user }];

  let attempt = 0;
  let lastText = "";
  let lastStopReason: string | null = null;
  while (attempt < 2) {
    const response = await c.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages,
    });
    const block = response.content[0];
    const text = block.type === "text" ? block.text : "";
    lastText = text;
    lastStopReason = response.stop_reason ?? null;

    // Truncated output (max_tokens hit) is unrecoverable on its own — the
    // tail of the JSON is missing. Surface a clear error so we know to
    // increase maxTokens upstream rather than retrying with the same value.
    if (lastStopReason === "max_tokens") {
      throw new Error(
        `Claude output truncated at ${maxTokens} tokens (stop_reason=max_tokens). Increase maxTokens for this call.`
      );
    }

    try {
      return JSON.parse(stripCodeFence(text)) as T;
    } catch {
      // Ask the model to fix it on the next loop
      messages.push({ role: "assistant", content: text });
      messages.push({
        role: "user",
        content:
          "That response was not valid JSON. Return ONLY a valid JSON object — no commentary, no markdown fences.",
      });
      attempt += 1;
    }
  }
  throw new Error(
    `Claude returned non-JSON output after retry (stop_reason=${lastStopReason}): ${lastText.slice(0, 200)}`
  );
}
