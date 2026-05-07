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

/**
 * Load chat messages, scoped via JOIN on runs.user_id so this function is
 * safe to call directly (defense in depth — even if a future caller skips
 * loadChatContext, the messages are still auth-scoped).
 */
export async function loadChatMessages(
  runId: string,
  personaId: string,
  userId: number
): Promise<ChatMessage[]> {
  const { rows } = await db.query<ChatRow>(
    `SELECT pc.id, pc.messages FROM persona_chats pc
       JOIN runs r ON pc.run_id = r.id
       WHERE pc.run_id = $1 AND pc.persona_id = $2 AND r.user_id = $3;`,
    [runId, personaId, userId]
  );
  return rows[0]?.messages ?? [];
}

// Cost protection: cap chat usage to bound Anthropic spend per user.
// Per-chat keeps single conversations from running long; per-day caps
// across all chats so a single user can't burn through the budget.
export const CHAT_PER_CHAT_LIMIT = 30; // 15 user + 15 assistant messages
export const CHAT_PER_DAY_LIMIT = 100; // total across all chats

interface ChatCounts {
  perChat: number;
  perDay: number;
}

/**
 * Count messages relevant for rate-limit checks. perChat is the size of the
 * specific (runId, personaId) thread. perDay sums all messages from chats
 * the user touched in the last 24h (slight overcount when an old chat got a
 * recent reply, but that bias is fine for a cost cap).
 */
export async function getChatCounts(
  runId: string,
  personaId: string,
  userId: number
): Promise<ChatCounts> {
  const { rows } = await db.query<{
    target_count: string;
    day_count: string;
  }>(
    `WITH user_chats AS (
       SELECT pc.run_id, pc.persona_id, pc.messages, pc.updated_at
         FROM persona_chats pc
         JOIN runs r ON pc.run_id = r.id
         WHERE r.user_id = $3
     )
     SELECT
       COALESCE(
         (SELECT jsonb_array_length(messages) FROM user_chats
            WHERE run_id = $1 AND persona_id = $2),
         0
       )::text AS target_count,
       COALESCE(
         (SELECT SUM(jsonb_array_length(messages)) FROM user_chats
            WHERE updated_at > now() - interval '24 hours'),
         0
       )::text AS day_count;`,
    [runId, personaId, userId]
  );
  return {
    perChat: parseInt(rows[0]?.target_count ?? "0", 10),
    perDay: parseInt(rows[0]?.day_count ?? "0", 10),
  };
}

/**
 * Append a user message + assistant response to the chat. Creates the chat row
 * on first message (upsert via the unique index on run_id, persona_id).
 * Requires userId so the read-before-write also enforces ownership.
 */
export async function appendChatExchange(
  runId: string,
  personaId: string,
  userId: number,
  exchange: { user: ChatMessage; assistant: ChatMessage }
): Promise<void> {
  // Read-modify-write under the unique index. Concurrent writes to the same
  // chat are unlikely (one user, one persona) so we don't use a transaction.
  const existing = await loadChatMessages(runId, personaId, userId);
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
