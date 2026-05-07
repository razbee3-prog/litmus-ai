import { HAIKU, callClaudeJson } from "../claude";
import { GROUNDING_CLASSIFIER } from "../prompts";
import type { GroundingSnippet } from "./types";

const X_API_BASE = "https://api.x.com/2/tweets/search/recent";
const MAX_BODY_CHARS = 1500;

interface XTweet {
  id: string;
  text: string;
  created_at?: string;
}

interface Classification {
  relevant?: boolean;
  confidence?: number;
  raw_quote?: string;
  sentiment?: string;
  demographic_signal?: string;
}

async function searchX(
  bearerToken: string,
  query: string,
  maxResults: number
): Promise<XTweet[]> {
  const url = new URL(X_API_BASE);
  url.searchParams.set("query", query);
  url.searchParams.set("max_results", String(Math.max(10, Math.min(maxResults, 100))));
  url.searchParams.set("tweet.fields", "created_at,text,author_id");

  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${bearerToken}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (resp.status === 200) {
      const json = (await resp.json()) as { data?: XTweet[] };
      return json.data ?? [];
    }
    if (resp.status === 429) {
      await new Promise((r) => setTimeout(r, 15_000));
      return [];
    }
    return [];
  } catch {
    return [];
  }
}

async function classify(
  problemStatement: string,
  text: string
): Promise<Classification | null> {
  try {
    return await callClaudeJson<Classification>({
      model: HAIKU,
      system: GROUNDING_CLASSIFIER(problemStatement),
      user: `Tweet: ${text.slice(0, MAX_BODY_CHARS)}`,
      maxTokens: 512,
    });
  } catch {
    return null;
  }
}

export async function fetchTwitterGrounding({
  problemStatement,
  queries,
  targetCount = 50,
}: {
  problemStatement: string;
  queries: string[];
  targetCount?: number;
}): Promise<GroundingSnippet[]> {
  const bearer = process.env.X_BEARER_TOKEN;
  if (!bearer || queries.length === 0) return [];

  const seen = new Set<string>();
  const raw: XTweet[] = [];
  const perQuery = Math.max(10, Math.floor((targetCount / queries.length) * 2));

  for (const q of queries) {
    const tweets = await searchX(bearer, q, perQuery);
    for (const t of tweets) {
      if (!t.id || seen.has(t.id)) continue;
      seen.add(t.id);
      raw.push(t);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  const upper = Math.floor(targetCount * 1.3);
  const snippets: GroundingSnippet[] = [];
  const concurrency = 8;
  for (let i = 0; i < raw.length && snippets.length < upper; i += concurrency) {
    const batch = raw.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((t) => classify(problemStatement, t.text))
    );
    batch.forEach((tweet, idx) => {
      const c = results[idx];
      if (!c?.relevant) return;
      snippets.push({
        text: (c.raw_quote ?? tweet.text).slice(0, 500),
        full_post: tweet.text,
        source: "x",
        origin: "x.com",
        url: `https://x.com/i/status/${tweet.id}`,
        sentiment: c.sentiment ?? "neutral",
        demographic_signal: c.demographic_signal ?? "",
        relevance_score: c.confidence ?? 0.5,
        created_at: tweet.created_at ?? new Date().toISOString(),
      });
    });
  }

  snippets.sort((a, b) => b.relevance_score - a.relevance_score);
  return snippets.slice(0, targetCount);
}
