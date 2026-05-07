import Anthropic from "@anthropic-ai/sdk";
import { nanoid } from "nanoid";
import { db } from "./db";
import { HAIKU, claude } from "./pipeline/claude";
import { PERSONA_CHAT } from "./pipeline/prompts";
import type { Persona } from "./pipeline/personaGenerator";
import type { ConceptTranscript } from "./pipeline/interviewRunner";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  ts: string;
}

interface RunChatContextRow {
  user_id: number;
  problem: string;
  idea: string | null;
  personas: Persona[] | null;
  transcripts: ConceptTranscript[] | null;
}

export interface ChatContext {
  userId: number;
  problem: string;
  idea: string;
  persona: Persona;
  transcript: ConceptTranscript | null;
}

/**
 * Load all the context we need to roleplay a persona, scoped to the run owner.
 * Returns null if the run doesn't exist or doesn't belong to the user, or if
 * the persona id isn't in the run.
 */
export async function loadChatContext(
  runId: string,
  personaId: string,
  userId: number
): Promise<ChatContext | null> {
  const { rows } = await db.query<RunChatContextRow>(
    `SELECT user_id, problem, idea, personas, transcripts
       FROM runs WHERE id = $1 AND user_id = $2;`,
    [runId, userId]
  );
  const row = rows[0];
  if (!row) return null;
  if (!row.idea) return null;
  if (!row.personas) return null;

  const persona = row.personas.find((p) => p.id === personaId);
  if (!persona) return null;

  const transcript =
    row.transcripts?.find((t) => t.persona_id === personaId) ?? null;

  return {
    userId: row.user_id,
    problem: row.problem,
    idea: row.idea,
    persona,
    transcript,
  };
}

interface ChatRow {
  id: string;
  messages: ChatMessage[] | null;
}

export async function loadChatMessages(
  runId: string,
  personaId: string
): Promise<ChatMessage[]> {
  const { rows } = await db.query<ChatRow>(
    `SELECT id, messages FROM persona_chats
       WHERE run_id = $1 AND persona_id = $2;`,
    [runId, personaId]
  );
  return rows[0]?.messages ?? [];
}

/**
 * Append a user message + assistant response to the chat. Creates the chat row
 * on first message (upsert via the unique index on run_id, persona_id).
 */
export async function appendChatExchange(
  runId: string,
  personaId: string,
  exchange: { user: ChatMessage; assistant: ChatMessage }
): Promise<void> {
  // Read-modify-write under the unique index. Concurrent writes to the same
  // chat are unlikely (one user, one persona) so we don't use a transaction.
  const existing = await loadChatMessages(runId, personaId);
  const next = [...existing, exchange.user, exchange.assistant];

  await db.query(
    `INSERT INTO persona_chats (id, run_id, persona_id, messages)
       VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (run_id, persona_id) DO UPDATE
       SET messages = excluded.messages, updated_at = now();`,
    [`pc_${nanoid(10)}`, runId, personaId, JSON.stringify(next)]
  );
}

/**
 * Generate a persona-in-character reply to the latest user message.
 */
export async function generatePersonaReply(
  context: ChatContext,
  history: ChatMessage[],
  userMessage: string
): Promise<string> {
  const c = claude();
  const messages: Anthropic.MessageParam[] = [
    ...history.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user" as const, content: userMessage },
  ];

  const response = await c.messages.create({
    model: HAIKU,
    max_tokens: 512,
    system: PERSONA_CHAT({
      persona: context.persona,
      problem: context.problem,
      idea: context.idea,
      transcript: context.transcript ?? {},
      stance: context.persona.stance,
    }),
    messages,
  });
  const block = response.content[0];
  return block.type === "text" ? block.text.trim() : "";
}
