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
import { synthesize } from "./synthesizer";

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

    // Step F — synthesis
    await updateRunStatus(runId, "synthesizing");
    const report = await synthesize({
      problem: run.problem,
      idea: run.idea,
      audience: run.audience_raw,
      n: sampleSize,
      transcripts,
    });

    await markRunDone(runId, report);
    console.log(`[pipeline ${runId}] done`);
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

    // F — synthesis (same prompt; transcripts have different keys but the
    // synthesizer aggregates them into the same report shape)
    await updateRunStatus(runId, "synthesizing");
    const report = await synthesize({
      problem: run.problem,
      idea: designContext || `${run.design_urls.length} design screen(s)`,
      audience: run.audience_raw,
      n: sampleSize,
      transcripts: transcripts as unknown as import("./interviewRunner").ConceptTranscript[],
    });

    await markRunDone(runId, report);
    console.log(`[pipeline-usability ${runId}] done`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[pipeline-usability ${runId}] error: ${message}`, err);
    await markRunError(runId, message).catch(() => undefined);
  }
}
