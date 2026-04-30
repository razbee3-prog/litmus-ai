"""
Litmus AI: Reddit grounding fetcher.

Fetches posts via Arctic Shift (no API key needed), filters them for relevance
to the user's problem statement using a Haiku classifier, and returns
GroundingSnippet records that the persona generator injects as voice samples.

This is a pure-ish function — it does not write to any database. The
orchestrator caches results by (problem_hash, source) in Postgres.
"""

import json
import time
from datetime import datetime, timedelta, timezone

import requests

from ..shared.claude import HAIKU, client, strip_code_fence
from ..shared.prompts import GROUNDING_CLASSIFIER
from .types import GroundingSnippet

ARCTIC_SHIFT_BASE = "https://arctic-shift.photon-reddit.com"
DEFAULT_LOOKBACK_DAYS = 30
MAX_BODY_CHARS = 2000


def _fetch_subreddit(subreddit: str, after_date: str, limit: int = 100) -> list[dict]:
    url = f"{ARCTIC_SHIFT_BASE}/api/posts/search"
    params = {
        "subreddit": subreddit,
        "after": after_date,
        "limit": min(limit, 100),
        "sort": "desc",
    }
    try:
        resp = requests.get(url, params=params, timeout=30)
        if resp.status_code == 200:
            return resp.json().get("data", [])
        if resp.status_code == 429:
            time.sleep(5)
            return []
        return []
    except requests.RequestException:
        return []


def _classify(claude, problem_statement: str, title: str, body: str) -> dict | None:
    system = GROUNDING_CLASSIFIER.format(problem_statement=problem_statement)
    content = f"Title: {title}\nBody: {body[:MAX_BODY_CHARS]}"
    try:
        response = claude.messages.create(
            model=HAIKU,
            max_tokens=512,
            system=system,
            messages=[{"role": "user", "content": content}],
        )
        text = strip_code_fence(response.content[0].text)
        return json.loads(text)
    except (json.JSONDecodeError, Exception):
        return None


def fetch_grounding(
    problem_statement: str,
    subreddits: list[str],
    target_count: int = 50,
    lookback_days: int = DEFAULT_LOOKBACK_DAYS,
) -> list[GroundingSnippet]:
    """Fetch and classify Reddit posts to produce grounding snippets.

    Args:
        problem_statement: The user's problem statement — drives relevance filtering.
        subreddits: Subreddit names without the r/ prefix.
        target_count: Approximate number of relevant snippets to return.
        lookback_days: Time window for posts.

    Returns:
        Sorted list (highest relevance first) of GroundingSnippet dicts.
    """
    claude = client()
    after_date = (datetime.now() - timedelta(days=lookback_days)).strftime("%Y-%m-%d")

    raw_posts: list[dict] = []
    posts_per_sub = max(20, (target_count // max(len(subreddits), 1)) * 3)

    for i, sub in enumerate(subreddits):
        posts = _fetch_subreddit(sub, after_date, limit=posts_per_sub)
        for p in posts:
            body = (p.get("selftext") or "")[:MAX_BODY_CHARS]
            if len(body) < 50:
                continue
            raw_posts.append(
                {
                    "subreddit": sub,
                    "title": p.get("title", ""),
                    "body": body,
                    "permalink": p.get("permalink", ""),
                    "created_utc": (
                        datetime.fromtimestamp(p.get("created_utc", 0), tz=timezone.utc).isoformat()
                        if p.get("created_utc")
                        else datetime.now(timezone.utc).isoformat()
                    ),
                }
            )
        if i < len(subreddits) - 1:
            time.sleep(0.5)

    snippets: list[GroundingSnippet] = []
    upper = int(target_count * 1.3)
    for post in raw_posts:
        if len(snippets) >= upper:
            break
        classification = _classify(claude, problem_statement, post["title"], post["body"])
        if not classification or not classification.get("relevant"):
            continue
        url = f"https://reddit.com{post['permalink']}" if post["permalink"] else ""
        snippets.append(
            GroundingSnippet(
                text=(classification.get("raw_quote") or "")[:500],
                full_post=f"{post['title']}\n\n{post['body']}",
                source="reddit",
                origin=post["subreddit"],
                url=url,
                sentiment=classification.get("sentiment", "neutral"),
                demographic_signal=classification.get("demographic_signal", ""),
                relevance_score=float(classification.get("confidence") or 0.5),
                created_at=post["created_utc"],
            )
        )

    snippets.sort(key=lambda s: s["relevance_score"], reverse=True)
    return snippets[:target_count]
