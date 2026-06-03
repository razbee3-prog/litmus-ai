import { db } from "@/lib/db";
import {
  loadRunForPipeline,
  updateRunStatus,
  saveAudienceAxes,
  savePersonas,
  saveTranscripts,
  markRunDone,
  markRunError,
} from "@/lib/runs";
import { parseAudience } from "./audienceParser";
import { extractTopic } from "./topicExtractor";
import { fetchRedditGrounding } from "./grounding/reddit";
import { fetchTwitterGrounding } from "./grounding/twitter";
import { generatePersonas } from "./personaGenerator";
import { runConceptInterviews } from "./interviewRunner";
import { runUsabilityInterviews } from "./usabilityInterviewRunner";

/**
 * Hand the synthesis step off to /api/pipeline/finalize. That endpoint runs
 * in a separate Vercel function with its own 5-min maxDuration budget — so
 * even when this orchestrator function has already burned 4 min on grounding
 * + interviews, synthesis still gets the full 5 min on its own.
 *
 * Retries once on network error with a 2-second backoff. If both attempts
 * fail, we mark the run errored ourselves so the user sees what happened.
 */
async function handoffToFinalize(runId: string): Promise<void> {
  const baseUrl = process.env.AUTH_URL;
  const secret = process.env.PIPELINE_INVOKE_SECRET;
  if (!baseUrl || !secret) {
    throw new Error(
      "AUTH_URL or PIPELINE_INVOKE_SECRET not set — cannot hand off to finalize"
    );
  }
  const url = `${baseUrl.replace(/\/$/, "")}/api/pipeline/finalize`;

  const attempt = async (): Promise<Response> => {
    return fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-pipeline-secret": secret,
      },
      body: JSON.stringify({ runId }),
      // Brief timeout — we only need the receiver to acknowledge 202,
      // not finish synthesis.
      signal: AbortSignal.timeout(15_000),
    });
  };

  let lastError: unknown = null;
  for (let i = 0; i < 2; i++) {
    try {
      const resp = await attempt();
      if (resp.ok) {
        console.log(`[pipeline ${runId}] handed off to /api/pipeline/finalize`);
        return;
      }
      lastError = new Error(`Finalize endpoint returned ${resp.status}`);
    } catch (err) {
      lastError = err;
    }
    if (i === 0) await new Promise((r) => setTimeout(r, 2000));
  }
  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Could not hand off to finalize after retry: ${msg}`);
}

/**
 * Drives a queued run end-to-end. Updates `runs.status` at each step so the
 * polling client can show progress. Catches and logs errors per step but
 * marks the run as 'error' if anything fatal happens.
 *
 * Designed to be invoked from `after()` after the user is redirected to
 * /runs/[id] — the user sees the live status update as the pipeline progresses.
 */
export async function runConceptPipeline(runId: string): Promise<void> {
  console.log(`[pipeline ${runId}] starting`);
  try {
    const run = await loadRunForPipeline(runId);
    if (!run) {
      console.error(`[pipeline ${runId}] run not found`);
      return;
    }
    if (run.status !== "queued") {
      console.warn(`[pipeline ${runId}] not in queued state (${run.status}); skipping`);
      return;
    }

    if (!run.idea) {
      await markRunError(runId, "Concept run has no idea text");
      return;
    }

    const sampleSize = run.sample_size as 10 | 30;
    const interviewModel = run.interview_model;

    // Step A — audience parsing
    await updateRunStatus(runId, "parsing");
    const audienceAxes = await parseAudience(run.audience_raw);
    await saveAudienceAxes(runId, audienceAxes);
    console.log(`[pipeline ${runId}] audience parsed`);

    // Step B — topic extraction
    const topic = await extractTopic({
      problem: run.problem,
      ideaContext: run.idea,
      audienceAxes,
    });
    console.log(
      `[pipeline ${runId}] topic extracted: ${topic.subreddits.length} subs, ${topic.x_queries.length} x queries`
    );

    // Step C — grounding fetch (Reddit + X in parallel)
    await updateRunStatus(runId, "grounding");
    const targetGrounding = Math.max(50, sampleSize * 2);
    const [reddit, twitter] = await Promise.all([
      fetchRedditGrounding({
        problemStatement: run.problem,
        subreddits: topic.subreddits,
        targetCount: Math.ceil(targetGrounding * 0.7),
      }),
      fetchTwitterGrounding({
        problemStatement: run.problem,
        queries: topic.x_queries,
        targetCount: Math.ceil(targetGrounding * 0.3),
      }),
    ]);
    const grounding = [...reddit, ...twitter];
    console.log(
      `[pipeline ${runId}] grounding: ${reddit.length} reddit + ${twitter.length} x = ${grounding.length} snippets`
    );

    if (grounding.length === 0) {
      await markRunError(
        runId,
        "No grounding snippets found. Try a more specific problem statement."
      );
      return;
    }

    // Step D — persona generation
    await updateRunStatus(runId, "generating");
    const personas = await generatePersonas({
      n: sampleSize,
      problem: run.problem,
      audienceAxes,
      grounding,
    });
    await savePersonas(runId, personas);
    console.log(`[pipeline ${runId}] generated ${personas.length} personas`);

    // Step E — interviews
    await updateRunStatus(runId, "interviewing");
    const transcripts = await runConceptInterviews({
      personas,
      problem: run.problem,
      idea: run.idea,
      interviewModel,
    });
    await saveTranscripts(runId, transcripts);
    console.log(
      `[pipeline ${runId}] ${transcripts.length}/${personas.length} interviews complete`
    );

    // Defensive minimum — a report on 2 out of 30 interviews would be
    // worse than honest failure. Require at least half the personas to
    // produce transcripts.
    const minTranscripts = Math.ceil(personas.length / 2);
    if (transcripts.length < minTranscripts) {
      await markRunError(
        runId,
        `Too few interviews completed (${transcripts.length}/${personas.length}). This usually means an Anthropic rate limit was hit. Try again in a minute.`
      );
      return;
    }

    // Step F — hand off synthesis to /api/pipeline/finalize so it runs
    // in a separate function with its own 5-min budget. Avoids the
    // Vercel maxDuration issue at N=30 Premium where synthesis used
    // to get killed mid-call.
    await handoffToFinalize(runId);
    console.log(`[pipeline ${runId}] handed off`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[pipeline ${runId}] error: ${message}`, err);
    await markRunError(runId, message).catch(() => undefined);
  }
}

interface UsabilityRunRow {
  id: string;
  user_id: number;
  status: string;
  problem: string;
  design_urls: string[] | null;
  design_context: string | null;
  audience_raw: string;
  sample_size: 10 | 30;
  interview_model: "haiku" | "sonnet";
}

/**
 * Drives a queued usability run end-to-end. Same pipeline as concept up to
 * persona generation, then runs vision-enabled interviews where each persona
 * reacts to the uploaded design screens.
 */
export async function runUsabilityPipeline(runId: string): Promise<void> {
  console.log(`[pipeline-usability ${runId}] starting`);
  try {
    const { rows } = await db.query<UsabilityRunRow>(
      `SELECT id, user_id, status, problem, design_urls, design_context,
              audience_raw, sample_size, interview_model
         FROM runs WHERE id = $1;`,
      [runId]
    );
    const run = rows[0];
    if (!run) {
      console.error(`[pipeline-usability ${runId}] run not found`);
      return;
    }
    if (run.status !== "queued") {
      console.warn(
        `[pipeline-usability ${runId}] not in queued state (${run.status}); skipping`
      );
      return;
    }
    if (!run.design_urls || run.design_urls.length === 0) {
      await markRunError(runId, "Usability run has no design images");
      return;
    }

    const sampleSize = run.sample_size as 10 | 30;
    const interviewModel = run.interview_model;
    const designContext = run.design_context ?? "";
    const stimulusForGrounding =
      designContext ||
      `A design intended to solve: ${run.problem}. ${run.design_urls.length} screen(s) uploaded.`;

    // A — audience parsing
    await updateRunStatus(runId, "parsing");
    const audienceAxes = await parseAudience(run.audience_raw);
    await saveAudienceAxes(runId, audienceAxes);
    console.log(`[pipeline-usability ${runId}] audience parsed`);

    // B — topic extraction
    const topic = await extractTopic({
      problem: run.problem,
      ideaContext: stimulusForGrounding,
      audienceAxes,
    });
    console.log(
      `[pipeline-usability ${runId}] topic: ${topic.subreddits.length} subs, ${topic.x_queries.length} x queries`
    );

    // C — grounding
    await updateRunStatus(runId, "grounding");
    const targetGrounding = Math.max(50, sampleSize * 2);
    const [reddit, twitter] = await Promise.all([
      fetchRedditGrounding({
        problemStatement: run.problem,
        subreddits: topic.subreddits,
        targetCount: Math.ceil(targetGrounding * 0.7),
      }),
      fetchTwitterGrounding({
        problemStatement: run.problem,
        queries: topic.x_queries,
        targetCount: Math.ceil(targetGrounding * 0.3),
      }),
    ]);
    const grounding = [...reddit, ...twitter];
    console.log(
      `[pipeline-usability ${runId}] grounding: ${reddit.length} reddit + ${twitter.length} x = ${grounding.length} snippets`
    );
    if (grounding.length === 0) {
      await markRunError(
        runId,
        "No grounding snippets found. Try a more specific problem statement."
      );
      return;
    }

    // D — personas
    await updateRunStatus(runId, "generating");
    const personas = await generatePersonas({
      n: sampleSize,
      problem: run.problem,
      audienceAxes,
      grounding,
    });
    await savePersonas(runId, personas);
    console.log(
      `[pipeline-usability ${runId}] generated ${personas.length} personas`
    );

    // E — vision-enabled interviews
    await updateRunStatus(runId, "interviewing");
    const transcripts = await runUsabilityInterviews({
      personas,
      problem: run.problem,
      designContext,
      imageUrls: run.design_urls,
      interviewModel,
    });
    await saveTranscripts(runId, transcripts);
    console.log(
      `[pipeline-usability ${runId}] ${transcripts.length}/${personas.length} interviews complete`
    );
    const minUsabilityTranscripts = Math.ceil(personas.length / 2);
    if (transcripts.length < minUsabilityTranscripts) {
      await markRunError(
        runId,
        `Too few interviews completed (${transcripts.length}/${personas.length}). This usually means an Anthropic rate limit was hit on vision calls. Try again in a minute, or switch to Standard quality.`
      );
      return;
    }

    // F — hand off synthesis to /api/pipeline/finalize for its own
    // 5-min budget. Same rationale as the concept pipeline. The finalize
    // endpoint inspects run.mode to use the right stimulus text.
    await handoffToFinalize(runId);
    console.log(`[pipeline-usability ${runId}] handed off`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[pipeline-usability ${runId}] error: ${message}`, err);
    await markRunError(runId, message).catch(() => undefined);
  }
}
