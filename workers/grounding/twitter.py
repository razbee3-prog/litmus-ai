"""
Litmus AI: X/Twitter grounding fetcher.

Searches X for posts matching the problem space, classifies for relevance,
and returns GroundingSnippet records.
"""

import json
import os
import time
from datetime import datetime, timezone

import requests

from ..shared.claude import HAIKU, client, strip_code_fence
from ..shared.prompts import GROUNDING_CLASSIFIER
from .types import GroundingSnippet

X_API_BASE = "https://api.x.com/2/tweets/search/recent"
MAX_BODY_CHARS = 1500


def _search_x(bearer_token: str, query: str, max_results: int = 20) -> list[dict]:
    headers = {"Authorization": f"Bearer {bearer_token}"}
    params = {
        "query": query,
        "max_results": min(max(max_results, 10), 100),
        "tweet.fields": "created_at,public_metrics,author_id,text",
    }
    try:
        resp = requests.get(X_API_BASE, headers=headers, params=params, timeout=30)
        if resp.status_code == 200:
            return resp.json().get("data", [])
        if resp.status_code == 429:
            time.sleep(15)
            return []
        return []
    except requests.RequestException:
        return []


def _classify(claude, problem_statement: str, text: str) -> dict | None:
    system = GROUNDING_CLASSIFIER.format(problem_statement=problem_statement)
    try:
        response = claude.messages.create(
            model=HAIKU,
            max_tokens=512,
            system=system,
            messages=[{"role": "user", "content": f"Tweet: {text[:MAX_BODY_CHARS]}"}],
        )
        return json.loads(strip_code_fence(response.content[0].text))
    except (json.JSONDecodeError, Exception):
        return None


def fetch_grounding(
    problem_statement: str,
    queries: list[str],
    target_count: int = 50,
) -> list[GroundingSnippet]:
    """Fetch and classify X posts to produce grounding snippets.

    Args:
        problem_statement: User's problem statement — drives relevance filtering.
        queries: X search queries (recommended: include `-is:retweet lang:en`).
        target_count: Approximate number of relevant snippets to return.

    Returns:
        Sorted list (highest relevance first) of GroundingSnippet dicts.
    """
    bearer_token = os.environ.get("X_BEARER_TOKEN")
    if not bearer_token:
        raise RuntimeError("X_BEARER_TOKEN not set")
    claude = client()

    seen_ids: set[str] = set()
    raw_tweets: list[dict] = []
    per_query = max(10, (target_count // max(len(queries), 1)) * 2)

    for i, query in enumerate(queries):
        tweets = _search_x(bearer_token, query, max_results=per_query)
        for t in tweets:
            tid = t.get("id")
            if not tid or tid in seen_ids:
                continue
            seen_ids.add(tid)
            raw_tweets.append(t)
        if i < len(queries) - 1:
            time.sleep(1)

    snippets: list[GroundingSnippet] = []
    upper = int(target_count * 1.3)
    for tweet in raw_tweets:
        if len(snippets) >= upper:
            break
        text = tweet.get("text", "")
        if len(text) < 30:
            continue
        classification = _classify(claude, problem_statement, text)
        if not classification or not classification.get("relevant"):
            continue
        created_at = tweet.get("created_at") or datetime.now(timezone.utc).isoformat()
        snippets.append(
            GroundingSnippet(
                text=(classification.get("raw_quote") or text)[:500],
                full_post=text,
                source="x",
                origin="x.com",
                url=f"https://x.com/i/status/{tweet['id']}",
                sentiment=classification.get("sentiment", "neutral"),
                demographic_signal=classification.get("demographic_signal", ""),
                relevance_score=float(classification.get("confidence") or 0.5),
                created_at=created_at,
            )
        )

    snippets.sort(key=lambda s: s["relevance_score"], reverse=True)
    return snippets[:target_count]
