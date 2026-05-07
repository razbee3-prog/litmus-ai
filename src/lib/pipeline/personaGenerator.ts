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
  n: 10 | 30;
  problem: string;
  audienceAxes: AudienceAxes;
  grounding: GroundingSnippet[];
}): Promise<Persona[]> {
  // Sonnet handles up to ~30 personas in one shot. ~600 tokens per persona,
  // so N=30 needs ~18k output tokens. Sonnet 4.5 supports 64k output by
  // default; we use 32k for headroom.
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
    maxTokens: 32000,
  });
}
