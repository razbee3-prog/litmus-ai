"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { nanoid } from "nanoid";
import { auth } from "./auth";
import { db } from "./db";
import {
  deleteRun as deleteRunRow,
  getDailyRateLimit,
  markRunError,
} from "./runs";
import { runConceptPipeline, runUsabilityPipeline } from "./pipeline/orchestrator";
import {
  CHAT_PER_CHAT_LIMIT,
  CHAT_PER_DAY_LIMIT,
  appendChatExchange,
  generatePersonaReply,
  getChatCounts,
  loadChatContext,
  loadChatMessages,
  type ChatMessage,
} from "./personaChat";
import type { InterviewModel, SampleSize } from "./types";

interface CreateConceptRunInput {
  problem: string;
  idea: string;
  audience: string;
  sampleSize: SampleSize;
  interviewModel: InterviewModel;
  ideaTitle?: string;
}

export async function createConceptRun(input: CreateConceptRunInput) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }
  const userId = parseInt(session.user.id, 10);

  // Free-tier rate limit — keep LLM costs bounded. The dashboard shows
  // "X/N today" derived from the same 24-hour window.
  const rate = await getDailyRateLimit(userId);
  if (rate.used >= rate.limit) {
    throw new Error(
      `Daily limit reached (${rate.used}/${rate.limit}). Free tier resets every 24 hours.`
    );
  }

  // Basic server-side validation (defense in depth — the client also validates)
  const problem = input.problem.trim();
  const idea = input.idea.trim();
  const audience = input.audience.trim();
  if (!problem || !idea || !audience) {
    throw new Error("Missing required fields");
  }
  if (![10, 30].includes(input.sampleSize)) {
    throw new Error("Invalid sample size");
  }
  if (!["haiku", "sonnet"].includes(input.interviewModel)) {
    throw new Error("Invalid interview model");
  }

  const id = `r_${nanoid(10)}`;

  await db.query(
    `INSERT INTO runs
       (id, user_id, mode, status, problem, idea, audience_raw, sample_size,
        interview_model)
     VALUES ($1, $2, 'concept', 'queued', $3, $4, $5, $6, $7);`,
    [id, userId, problem, idea, audience, input.sampleSize, input.interviewModel]
  );

  // Kick off the pipeline asynchronously. `after()` keeps the function alive
  // past the redirect, so the user lands on /runs/[id] (which polls) while the
  // pipeline updates status as it progresses.
  after(async () => {
    await runConceptPipeline(id);
  });

  redirect(`/runs/${id}`);
}

/**
 * Re-run a failed run in place. Resets the row to status='queued', clears
 * stale pipeline output, and kicks off the appropriate pipeline (concept or
 * usability) via after(). The user lands back on /runs/[id] which then
 * polls and shows live status as the pipeline progresses.
 *
 * Idempotent-ish: if the run isn't in 'error' state, redirect without
 * touching it (handles double-click / stale UI).
 */
export async function retryRun(runId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const { rows } = await db.query<{ mode: "concept" | "usability"; status: string }>(
    `SELECT mode, status FROM runs WHERE id = $1 AND user_id = $2;`,
    [runId, userId]
  );
  if (rows.length === 0) {
    redirect("/"); // not your run, or doesn't exist
  }
  if (rows[0].status !== "error") {
    // already retried or still running; bounce back to the run page no-op
    redirect(`/runs/${runId}`);
  }

  const mode = rows[0].mode;

  await db.query(
    `UPDATE runs SET status='queued', personas=NULL, transcripts=NULL,
       report=NULL, error=NULL, audience_axes=NULL, completed_at=NULL
       WHERE id = $1 AND user_id = $2;`,
    [runId, userId]
  );

  after(async () => {
    if (mode === "usability") {
      await runUsabilityPipeline(runId);
    } else {
      await runConceptPipeline(runId);
    }
  });

  redirect(`/runs/${runId}`);
}

/**
 * Stop an in-flight run. Sets status='error' with the special reason
 * "Stopped by you" so the existing error block renders it naturally.
 *
 * Orchestrator's updateRunStatus / markRunDone / markRunError all refuse to
 * overwrite terminal states, so this Stop wins even if the pipeline is
 * mid-step. The currently-executing Anthropic call finishes (we can't cancel
 * mid-API-call), but no further pipeline work happens.
 */
export async function stopRun(runId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  // Ownership check
  const { rows } = await db.query(
    `SELECT status FROM runs WHERE id = $1 AND user_id = $2;`,
    [runId, userId]
  );
  if (rows.length === 0) redirect("/");

  await markRunError(runId, "Stopped by you");
  redirect(`/runs/${runId}`);
}

/**
 * Delete a finished or failed run row. Requires ownership. Cascades to
 * persona_chats via the FK. Redirects to the dashboard.
 */
export async function deleteRun(runId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const ok = await deleteRunRow(runId, userId);
  if (!ok) redirect("/"); // not yours or already gone
  redirect("/");
}

/* ---------------- Usability runs ---------------- */

interface CreateUsabilityRunInput {
  problem: string;
  designUrls: string[];
  designContext?: string;
  audience: string;
  sampleSize: SampleSize;
  interviewModel: InterviewModel;
}

export async function createUsabilityRun(input: CreateUsabilityRunInput) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const rate = await getDailyRateLimit(userId);
  if (rate.used >= rate.limit) {
    throw new Error(
      `Daily limit reached (${rate.used}/${rate.limit}). Free tier resets every 24 hours.`
    );
  }

  const problem = input.problem.trim();
  const audience = input.audience.trim();
  if (!problem || !audience) throw new Error("Missing required fields");
  if (!Array.isArray(input.designUrls) || input.designUrls.length === 0) {
    throw new Error("At least one design image is required");
  }
  if (input.designUrls.length > 8) throw new Error("Max 8 design images");
  if (![10, 30].includes(input.sampleSize)) {
    throw new Error("Invalid sample size");
  }
  if (!["haiku", "sonnet"].includes(input.interviewModel)) {
    throw new Error("Invalid interview model");
  }

  const id = `r_${nanoid(10)}`;

  await db.query(
    `INSERT INTO runs
       (id, user_id, mode, status, problem, design_urls, design_context,
        audience_raw, sample_size, interview_model)
     VALUES ($1, $2, 'usability', 'queued', $3, $4, $5, $6, $7, $8);`,
    [
      id,
      userId,
      problem,
      input.designUrls,
      input.designContext?.trim() || null,
      audience,
      input.sampleSize,
      input.interviewModel,
    ]
  );

  after(async () => {
    await runUsabilityPipeline(id);
  });

  redirect(`/runs/${id}`);
}

/* ---------------- Persona chat-back ---------------- */

export interface PersonaChatResult {
  user: ChatMessage;
  assistant: ChatMessage;
}

export async function sendPersonaMessage(input: {
  runId: string;
  personaId: string;
  content: string;
}): Promise<PersonaChatResult> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = parseInt(session.user.id, 10);

  const trimmed = input.content.trim();
  if (!trimmed) throw new Error("Empty message");
  if (trimmed.length > 2000) throw new Error("Message too long (max 2000 chars)");

  const context = await loadChatContext(input.runId, input.personaId, userId);
  if (!context) throw new Error("Persona not found or not yours");

  // Cost-protection rate limits. Reads chat counts and the persona's
  // existing thread length in a single query.
  const counts = await getChatCounts(input.runId, input.personaId, userId);
  if (counts.perChat >= CHAT_PER_CHAT_LIMIT) {
    throw new Error(
      `This conversation hit the per-thread limit (${CHAT_PER_CHAT_LIMIT} messages). Start a new test for fresh conversations.`
    );
  }
  if (counts.perDay >= CHAT_PER_DAY_LIMIT) {
    throw new Error(
      `Daily chat limit reached (${counts.perDay}/${CHAT_PER_DAY_LIMIT} messages). It resets in 24 hours.`
    );
  }

  const history = await loadChatMessages(input.runId, input.personaId, userId);
  const reply = await generatePersonaReply(context, history, trimmed);

  const now = new Date().toISOString();
  const userMsg: ChatMessage = { role: "user", content: trimmed, ts: now };
  const assistantMsg: ChatMessage = {
    role: "assistant",
    content: reply || "(persona did not respond)",
    ts: new Date().toISOString(),
  };

  await appendChatExchange(input.runId, input.personaId, userId, {
    user: userMsg,
    assistant: assistantMsg,
  });

  return { user: userMsg, assistant: assistantMsg };
}
