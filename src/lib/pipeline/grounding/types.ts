export interface GroundingSnippet {
  text: string;
  full_post: string;
  source: "reddit" | "x";
  origin: string;
  url: string;
  sentiment: string;
  demographic_signal: string;
  relevance_score: number;
  created_at: string;
}
