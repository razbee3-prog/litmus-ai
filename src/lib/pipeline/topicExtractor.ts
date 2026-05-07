import { SONNET, callClaudeJson } from "./claude";
import { TOPIC_EXTRACTOR } from "./prompts";
import type { AudienceAxes } from "./audienceParser";

export interface TopicExtraction {
  primary_keywords: string[];
  subreddits: string[];
  x_queries: string[];
  exclusion_terms: string[];
}

export async function extractTopic(input: {
  problem: string;
  ideaContext: string;
  audienceAxes: AudienceAxes;
}): Promise<TopicExtraction> {
  return callClaudeJson<TopicExtraction>({
    model: SONNET,
    system: TOPIC_EXTRACTOR(input),
    user:
      "Extract the grounding queries now, following the schema and rules above.",
    maxTokens: 1024,
  });
}
