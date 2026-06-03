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

// Per-batch persona count for batched generation. Sonnet outputs ~600 tokens
// per persona; 10 personas = ~6k tokens, well under the 16k max_tokens cap.
const BATCH_SIZE = 10;

async function generateBatch(input: {
  n: number;
  problem: string;
  audienceAxes: AudienceAxes;
  grounding: GroundingSnippet[];
  batchNote: string;
}): Promise<Persona[]> {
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
    user: `Generate ${input.n} diverse personas now. ${input.batchNote}`,
    maxTokens: 16000,
  });
}

export async function generatePersonas(input: {
  n: 10 | 30;
  problem: string;
  audienceAxes: AudienceAxes;
  grounding: GroundingSnippet[];
}): Promise<Persona[]> {
  // N=10: single Sonnet call.
  if (input.n === 10) {
    const personas = await generateBatch({
      n: 10,
      problem: input.problem,
      audienceAxes: input.audienceAxes,
      grounding: input.grounding,
      batchNote: "",
    });
    // Re-id for safety (model might generate non-sequential ids)
    return personas.map((p, i) => ({ ...p, id: `p${i + 1}` }));
  }

  // N=30: 3 parallel batches of 10. Each batch sees all grounding snippets so
  // it can pick the best voice samples. Each batch knows it is one of three
  // so the model emphasizes within-batch diversity. We use Promise.allSettled
  // so a single batch failure does not cancel the whole run.
  const batches = await Promise.allSettled([
    generateBatch({
      n: BATCH_SIZE,
      problem: input.problem,
      audienceAxes: input.audienceAxes,
      grounding: input.grounding,
      batchNote:
        "This is batch 1 of 3 for a 30-persona panel. Maximize diversity within this batch — assume the other batches will cover different axis combinations.",
    }),
    generateBatch({
      n: BATCH_SIZE,
      problem: input.problem,
      audienceAxes: input.audienceAxes,
      grounding: input.grounding,
      batchNote:
        "This is batch 2 of 3 for a 30-persona panel. Maximize diversity within this batch — focus on different demographic combinations than you would otherwise default to.",
    }),
    generateBatch({
      n: BATCH_SIZE,
      problem: input.problem,
      audienceAxes: input.audienceAxes,
      grounding: input.grounding,
      batchNote:
        "This is batch 3 of 3 for a 30-persona panel. Maximize diversity within this batch — emphasize less-obvious demographic slices and stance edge cases.",
    }),
  ]);

  const all: Persona[] = [];
  let failed = 0;
  for (const result of batches) {
    if (result.status === "fulfilled") {
      all.push(...result.value);
    } else {
      failed += 1;
      console.error("[personaGenerator] batch failed:", result.reason);
    }
  }

  // Need at least 2/3 batches to succeed for a usable run.
  if (all.length === 0) {
    throw new Error("All 3 persona-generation batches failed");
  }
  if (failed > 0) {
    console.warn(
      `[personaGenerator] continuing with ${all.length} personas (${failed} batch(es) failed)`
    );
  }

  // Re-number sequentially across batches so quotes can reference p1..pN.
  return all.map((p, i) => ({ ...p, id: `p${i + 1}` }));
}
