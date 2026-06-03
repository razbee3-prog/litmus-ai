import Anthropic from "@anthropic-ai/sdk";
import { HAIKU, SONNET, claude, stripCodeFence } from "./claude";
import { USABILITY_INTERVIEW } from "./prompts";
import type { Persona } from "./personaGenerator";

export interface UsabilityTranscript {
  persona_id: string;
  first_glance: string;
  first_action: string;
  confusion_points: string;
  missing_or_expected: string;
  trust_signals: string;
  mental_model_match: string;
  predicted_next_action: string;
  memorable_quote: string;
}

async function runOne(input: {
  persona: Persona;
  problem: string;
  designContext: string;
  imageUrls: string[];
  model: string;
}): Promise<UsabilityTranscript | null> {
  const c = claude();
  const system = USABILITY_INTERVIEW({
    persona: input.persona,
    problem: input.problem,
    designContext: input.designContext,
    imageCount: input.imageUrls.length,
    stance: input.persona.stance,
  });

  const content: Anthropic.ContentBlockParam[] = input.imageUrls.map(
    (url) =>
      ({
        type: "image",
        source: { type: "url", url },
      }) as Anthropic.ImageBlockParam
  );
  content.push({
    type: "text",
    text: "Answer the 7 usability questions now, in JSON. Stay strictly in JSON.",
  });

  try {
    const response = await c.messages.create({
      model: input.model,
      max_tokens: 1024,
      system,
      messages: [{ role: "user", content }],
    });
    const block = response.content[0];
    const text = block.type === "text" ? block.text : "";
    const partial = JSON.parse(stripCodeFence(text)) as Omit<
      UsabilityTranscript,
      "persona_id"
    >;
    return { persona_id: input.persona.id, ...partial };
  } catch {
    return null;
  }
}

export async function runUsabilityInterviews(input: {
  personas: Persona[];
  problem: string;
  designContext: string;
  imageUrls: string[];
  interviewModel: "haiku" | "sonnet";
}): Promise<UsabilityTranscript[]> {
  const model = input.interviewModel === "sonnet" ? SONNET : HAIKU;
  // Vision payloads + Sonnet are even heavier than concept Sonnet — drop
  // concurrency to 4 for premium usability runs.
  const concurrency = input.interviewModel === "sonnet" ? 4 : 6;
  const transcripts: UsabilityTranscript[] = [];

  for (let i = 0; i < input.personas.length; i += concurrency) {
    const batch = input.personas.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((persona) =>
        runOne({
          persona,
          problem: input.problem,
          designContext: input.designContext,
          imageUrls: input.imageUrls,
          model,
        })
      )
    );
    for (const t of results) if (t) transcripts.push(t);
  }

  return transcripts;
}
