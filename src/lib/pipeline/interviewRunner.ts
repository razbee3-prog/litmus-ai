import { HAIKU, SONNET, callClaudeJson } from "./claude";
import { CONCEPT_INTERVIEW } from "./prompts";
import type { Persona } from "./personaGenerator";

export interface ConceptTranscript {
  persona_id: string;
  current_behavior: string;
  gut_reaction: string;
  pain_fit: string;
  willingness: string;
  concerns: string;
  what_would_unlock: string;
  vs_today: string;
  memorable_quote: string;
}

async function runOne(input: {
  persona: Persona;
  problem: string;
  idea: string;
  model: string;
}): Promise<ConceptTranscript | null> {
  try {
    const partial = await callClaudeJson<Omit<ConceptTranscript, "persona_id">>({
      model: input.model,
      system: CONCEPT_INTERVIEW({
        persona: input.persona,
        problem: input.problem,
        idea: input.idea,
        stance: input.persona.stance,
      }),
      user: "Answer the 7 interview questions now, in JSON.",
      maxTokens: 1024,
    });
    return { persona_id: input.persona.id, ...partial };
  } catch {
    return null;
  }
}

export async function runConceptInterviews(input: {
  personas: Persona[];
  problem: string;
  idea: string;
  interviewModel: "haiku" | "sonnet";
  /** progress callback fired after each interview completes (1-indexed) */
  onProgress?: (done: number, total: number) => void | Promise<void>;
}): Promise<ConceptTranscript[]> {
  const model = input.interviewModel === "sonnet" ? SONNET : HAIKU;
  // Concurrency cap — Sonnet has stricter tier limits + longer latency, so we
  // throttle more aggressively. Haiku is cheaper to fan out.
  const concurrency = input.interviewModel === "sonnet" ? 6 : 12;
  const transcripts: ConceptTranscript[] = [];
  let done = 0;

  for (let i = 0; i < input.personas.length; i += concurrency) {
    const batch = input.personas.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((persona) =>
        runOne({ persona, problem: input.problem, idea: input.idea, model })
      )
    );
    for (const t of results) {
      if (t) transcripts.push(t);
      done += 1;
      if (input.onProgress) await input.onProgress(done, input.personas.length);
    }
  }

  return transcripts;
}
