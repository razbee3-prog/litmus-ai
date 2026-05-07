import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { runConceptPipeline, runUsabilityPipeline } from "@/lib/pipeline/orchestrator";

// Dev-only helper to re-trigger the pipeline for an existing queued or
// completed run. 404s in production. In dev, requires sign-in AND run
// ownership so a misconfigured laptop can't corrupt someone else's data.

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("not found", { status: 404 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = parseInt(session.user.id, 10);

  const body = (await req.json().catch(() => ({}))) as { runId?: string };
  const runId = body.runId;
  if (!runId) {
    return NextResponse.json(
      { error: "runId required in body" },
      { status: 400 }
    );
  }

  // Verify ownership BEFORE touching the row.
  const { rows: ownerRows } = await db.query<{ mode: "concept" | "usability" }>(
    `SELECT mode FROM runs WHERE id = $1 AND user_id = $2;`,
    [runId, userId]
  );
  if (ownerRows.length === 0) {
    return NextResponse.json(
      { error: "Run not found or not yours" },
      { status: 404 }
    );
  }
  const mode = ownerRows[0].mode;

  // Reset to queued so the pipeline will pick it up (orchestrator skips
  // non-queued rows).
  await db.query(
    `UPDATE runs SET status='queued', personas=NULL, transcripts=NULL,
       report=NULL, error=NULL, audience_axes=NULL, completed_at=NULL
       WHERE id=$1;`,
    [runId]
  );

  if (mode === "usability") {
    await runUsabilityPipeline(runId);
  } else {
    await runConceptPipeline(runId);
  }
  return NextResponse.json({ ok: true, runId, mode });
}
