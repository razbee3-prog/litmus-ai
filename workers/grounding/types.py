from typing import TypedDict


class GroundingSnippet(TypedDict):
    text: str
    full_post: str
    source: str
    origin: str
    url: str
    sentiment: str
    demographic_signal: str
    relevance_score: float
    created_at: str
