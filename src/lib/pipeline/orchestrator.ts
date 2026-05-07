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

    const sampleSize = run.sample_size as 10 | 30 | 100;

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
    });
    await saveTranscripts(runId, transcripts);
    console.log(
      `[pipeline ${runId}] ${transcripts.length}/${personas.length} interviews complete`
    );

    if (transcripts.length === 0) {
      await markRunError(runId, "All interviews failed.");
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
