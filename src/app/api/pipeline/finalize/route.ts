import { NextResponse } from "next/server";
import { after } from "next/server";
import { db } from "@/lib/db";
import { synthesize } from "@/lib/pipeline/synthesizer";
import { markRunDone, markRunError, updateRunStatus } from "@/lib/runs";
import type { ConceptTranscript } from "@/lib/pipeline/interviewRunner";

// The synthesis step runs in its OWN Vercel function so it gets its own
// 5-min maxDuration budget. The orchestrator (which does steps A through E
// — audience parse, topic, grounding, persona gen, interviews) calls us
// after saving transcripts, we return 202 immediately, then synthesize
// asynchronously via after().
//
// Auth: shared secret in the x-pipeline-secret header. Without it we 403.
// The runId is hard to guess (nanoid) but the secret is the actual gate.

export const maxDuration = 300;
export const dynamic = "force-dynamic";

interface RunRowForSynthesis {
  mode: "concept" | "usability";
  status: string;
  problem: string;
  idea: string | null;
  design_context: string | null;
  design_urls: string[] | null;
  audience_raw: string;
  sample_size: 10 | 30;
  transcripts: unknown[] | null;
}

export async function POST(req: Request) {
  const expected = process.env.PIPELINE_INVOKE_SECRET;
  if (!expected) {
    console.error("[finalize] PIPELINE_INVOKE_SECRET not set");
    return NextResponse.json({ error: "server misconfigured" }, { status: 500 });
  }
  const provided = req.headers.get("x-pipeline-secret");
  if (provided !== expected) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as { runId?: string };
  const runId = body.runId;
  if (!runId) {
    return NextResponse.json({ error: "runId required" }, { status: 400 });
  }

  // Load the run and verify it's in a state where we should synthesize
  const { rows } = await db.query<RunRowForSynthesis>(
    `SELECT mode, status, problem, idea, design_context, design_urls,
            audience_raw, sample_size, transcripts
       FROM runs WHERE id = $1;`,
    [runId]
  );
  const run = rows[0];
  if (!run) {
    return NextResponse.json({ error: "run not found" }, { status: 404 });
  }
  if (run.status === "done" || run.status === "error") {
    // Idempotent: orchestrator may have already triggered synthesis or
    // the user may have stopped the run. Don't overwrite either.
    return NextResponse.json({ skipped: true, reason: `already ${run.status}` });
  }
  if (!run.transcripts || run.transcripts.length === 0) {
    return NextResponse.json(
      { error: "no transcripts to synthesize" },
      { status: 400 }
    );
  }

  // Schedule the real work to run after we respond. This is the whole
  // point of the split — synthesis gets the function's full 5-min budget
  // independent of whatever the orchestrator already consumed.
  after(async () => {
    console.log(`[finalize ${runId}] starting synthesis`);
    try {
      await updateRunStatus(runId, "synthesizing");
      const ideaText =
        run.mode === "usability"
          ? run.design_context ||
            `${run.design_urls?.length ?? 0} design screen(s)`
          : run.idea ?? "";
      const report = await synthesize({
        problem: run.problem,
        idea: ideaText,
        audience: run.audience_raw,
        n: run.sample_size,
        transcripts: run.transcripts as ConceptTranscript[],
      });
      await markRunDone(runId, report);
      console.log(`[finalize ${runId}] done`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[finalize ${runId}] error:`, message);
      await markRunError(runId, message).catch(() => undefined);
    }
  });

  return NextResponse.json({ accepted: true, runId });
}
