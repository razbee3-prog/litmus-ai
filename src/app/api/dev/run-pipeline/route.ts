import { NextResponse } from "next/server";
import { runConceptPipeline, runUsabilityPipeline } from "@/lib/pipeline/orchestrator";

// Dev-only helper to trigger the pipeline for a specific run id without
// going through the full /new form flow. Useful for re-running existing
// queued rows during development.
//
// Usage:
//   curl -X POST http://localhost:3001/api/dev/run-pipeline \
//        -H "content-type: application/json" \
//        -d '{"runId":"r_xxxxxxxxxx"}'

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("not found", { status: 404 });
  }
  const body = (await req.json().catch(() => ({}))) as { runId?: string };
  const runId = body.runId;
  if (!runId) {
    return NextResponse.json(
      { error: "runId required in body" },
      { status: 400 }
    );
  }
  // Reset to queued so the pipeline will pick it up (orchestrator skips
  // non-queued rows). This is a destructive op so dev-gated only.
  const { db } = await import("@/lib/db");
  await db.query(
    `UPDATE runs SET status='queued', personas=NULL, transcripts=NULL,
       report=NULL, error=NULL, audience_axes=NULL, completed_at=NULL
       WHERE id=$1;`,
    [runId]
  );

  const { rows } = await db.query<{ mode: "concept" | "usability" }>(
    `SELECT mode FROM runs WHERE id=$1;`,
    [runId]
  );
  const mode = rows[0]?.mode;
  if (!mode) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  if (mode === "usability") {
    await runUsabilityPipeline(runId);
  } else {
    await runConceptPipeline(runId);
  }
  return NextResponse.json({ ok: true, runId, mode });
}
