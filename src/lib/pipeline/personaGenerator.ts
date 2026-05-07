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
  n: 10 | 30 | 100;
  problem: string;
  audienceAxes: AudienceAxes;
  grounding: GroundingSnippet[];
}): Promise<Persona[]> {
  // Sonnet handles up to ~30 personas in one shot reliably. For 100, we
  // generate in chunks of ~30 to stay within max_tokens limits.
  if (input.n <= 30) {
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
      maxTokens: 8192,
    });
  }

  // N=100 — split into batches of 30 / 30 / 40
  const batches = [30, 30, 40];
  const all: Persona[] = [];
  for (const size of batches) {
    const chunk = await callClaudeJson<Persona[]>({
      model: SONNET,
      system: PERSONA_GENERATOR({
        n: size,
        problem: input.problem,
        audienceAxes: input.audienceAxes,
        groundingSnippets: input.grounding.map((s) => ({
          text: s.text,
          demographic_signal: s.demographic_signal,
          url: s.url,
        })),
      }),
      user: `Generate ${size} diverse personas now (this is one batch of a larger run, so emphasize axis-diversity within this batch).`,
      maxTokens: 8192,
    });
    all.push(...chunk);
  }
  // Re-id sequentially
  return all.map((p, i) => ({ ...p, id: `p${i + 1}` }));
}
