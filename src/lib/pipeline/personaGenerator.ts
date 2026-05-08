import { SONNET, callClaudeJson } from "./claude";
import { PERSONA_GENERATOR } from "./prompts";
import type { AudienceAxes } from "./audienceParser";
import type { GroundingSnippet } from "./grounding/types";

export interface Persona {
  id: string;
  name: string;
  age: number;
  location: string;
  occupation: string;
  life_stage: string;
  stance: "sympathetic" | "neutral" | "contrarian";
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
  voice_samples: string[];
  voice_sample_urls: string[];
  background: string;
}

export async function generatePersonas(input: {
  n: 10;
  problem: string;
  audienceAxes: AudienceAxes;
  grounding: GroundingSnippet[];
}): Promise<Persona[]> {
  // N=10 needs ~6k output tokens (10 × ~600 each). 16k is 2.5x headroom.
  // Note: max_tokens > ~28k requires streaming on Anthropic's API (the
  // 10-minute rule). 16k stays well under that threshold and avoids the
  // streaming machinery while giving us plenty of room.
  return callClaudeJson<Persona[]>({
    model: SONNET,
    system: PERSONA_GENERATOR({
      n: input.n,
      problem: input.problem,
      audienceAxes: input.audienceAxes,
      groundingSnippets: input.grounding.map((s) => ({
        text: s.text,
        demographic_signal: s.demographic_signal,
        url: s.url,
      })),
    }),
    user: `Generate ${input.n} diverse personas now.`,
    maxTokens: 16000,
  });
}
