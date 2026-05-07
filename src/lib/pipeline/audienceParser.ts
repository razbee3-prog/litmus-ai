import { SONNET, callClaudeJson } from "./claude";
import { AUDIENCE_PARSER } from "./prompts";

export interface AudienceAxes {
  geography?: string[];
  age_range?: { min: number; max: number } | null;
  professions?: string[];
  domain_expertise?: "novice" | "intermediate" | "expert" | "mixed";
  life_stage?: string[];
  income_bracket?: "low" | "middle" | "high" | "mixed" | "unspecified";
  behavioral_signals?: string[];
}

export async function parseAudience(audienceRaw: string): Promise<AudienceAxes> {
  return callClaudeJson<AudienceAxes>({
    model: SONNET,
    system: AUDIENCE_PARSER,
    user: audienceRaw,
    maxTokens: 1024,
  });
}
