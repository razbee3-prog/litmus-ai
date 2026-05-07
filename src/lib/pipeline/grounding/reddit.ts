import { HAIKU, callClaudeJson } from "../claude";
import { GROUNDING_CLASSIFIER } from "../prompts";
import type { GroundingSnippet } from "./types";

const ARCTIC_SHIFT_BASE = "https://arctic-shift.photon-reddit.com";
const DEFAULT_LOOKBACK_DAYS = 30;
const MAX_BODY_CHARS = 2000;

// Pre-filter thresholds. We err on the side of including more posts now that
// the classifier prompt was softened — a few low-engagement posts getting
// classified is cheap, but missing relevant voices leaves the run with no
// grounding (real user-reported bug on book-recommendation problem).
const MIN_SCORE = 1; // exclude only deleted / brigade-downvoted posts
const MIN_BODY_CHARS = 50;

interface ArcticShiftPost {
  id?: string;
  title?: string;
  selftext?: string;
  permalink?: string;
  created_utc?: number;
  score?: number;
  num_comments?: number;
}

interface Classification {
  relevant?: boolean;
  confidence?: number;
  raw_quote?: string;
  pain_summary?: string;
  sentiment?: string;
  demographic_signal?: string;
}

async function fetchSubreddit(
  subreddit: string,
  afterDate: string,
  limit: number
): Promise<ArcticShiftPost[]> {
  const url = new URL(`${ARCTIC_SHIFT_BASE}/api/posts/search`);
  url.searchParams.set("subreddit", subreddit);
  url.searchParams.set("after", afterDate);
  url.searchParams.set("limit", String(Math.min(limit, 100)));
  url.searchParams.set("sort", "desc");

  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (resp.status === 200) {
      const json = (await resp.json()) as { data?: ArcticShiftPost[] };
      return json.data ?? [];
    }
    if (resp.status === 429) {
      // Rate limited — wait briefly and skip this sub for now
      await new Promise((r) => setTimeout(r, 5000));
      return [];
    }
    return [];
  } catch {
    return [];
  }
}

async function classify(
  problemStatement: string,
  title: string,
  body: string
): Promise<Classification | null> {
  try {
    return await callClaudeJson<Classification>({
      model: HAIKU,
      system: GROUNDING_CLASSIFIER(problemStatement),
      user: `Title: ${title}\nBody: ${body.slice(0, MAX_BODY_CHARS)}`,
      maxTokens: 512,
    });
  } catch {
    return null;
  }
}

export async function fetchRedditGrounding({
  problemStatement,
  subreddits,
  targetCount = 50,
  lookbackDays = DEFAULT_LOOKBACK_DAYS,
}: {
  problemStatement: string;
  subreddits: string[];
  targetCount?: number;
  lookbackDays?: number;
}): Promise<GroundingSnippet[]> {
  if (subreddits.length === 0) return [];
  const afterDate = new Date(Date.now() - lookbackDays * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const postsPerSub = Math.max(25, Math.floor((targetCount / subreddits.length) * 3));

  // Fetch all subreddits with mild parallelism (politeness to Arctic Shift)
  const rawPosts: { subreddit: string; post: ArcticShiftPost }[] = [];
  for (const sub of subreddits) {
    const posts = await fetchSubreddit(sub, afterDate, postsPerSub);
    for (const p of posts) {
      const body = (p.selftext ?? "").slice(0, MAX_BODY_CHARS);
      if (body.length < MIN_BODY_CHARS) continue;
      if ((p.score ?? 0) < MIN_SCORE) continue; // pre-filter low-engagement
      rawPosts.push({ subreddit: sub, post: p });
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  // Sort by score DESC globally so the highest-engagement posts get
  // classified first — we stop as soon as we hit the relevance target.
  rawPosts.sort((a, b) => (b.post.score ?? 0) - (a.post.score ?? 0));

  // Classify in parallel batches (Haiku is cheap and fast; cap concurrency to 8
  // so we don't hammer the Anthropic API and to keep tail latency bounded).
  const upper = Math.floor(targetCount * 1.3);
  const snippets: GroundingSnippet[] = [];
  const concurrency = 8;
  for (let i = 0; i < rawPosts.length && snippets.length < upper; i += concurrency) {
    const batch = rawPosts.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map(({ post }) =>
        classify(problemStatement, post.title ?? "", post.selftext ?? "")
      )
    );
    batch.forEach(({ subreddit, post }, idx) => {
      const c = results[idx];
      if (!c?.relevant) return;
      const url = post.permalink ? `https://reddit.com${post.permalink}` : "";
      const createdAt = post.created_utc
        ? new Date(post.created_utc * 1000).toISOString()
        : new Date().toISOString();
      snippets.push({
        text: (c.raw_quote ?? "").slice(0, 500),
        full_post: `${post.title ?? ""}\n\n${post.selftext ?? ""}`,
        source: "reddit",
        origin: subreddit,
        url,
        sentiment: c.sentiment ?? "neutral",
        demographic_signal: c.demographic_signal ?? "",
        relevance_score: c.confidence ?? 0.5,
        created_at: createdAt,
      });
    });
  }

  snippets.sort((a, b) => b.relevance_score - a.relevance_score);
  return snippets.slice(0, targetCount);
}
