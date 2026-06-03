import { db } from "./db";
import type { Run, RateLimit, RunMode, RunStatus, SampleSize } from "./types";

interface RunRow {
  id: string;
  mode: RunMode;
  status: RunStatus;
  problem: string;
  sample_size: SampleSize;
  interview_model?: "haiku" | "sonnet";
  created_at: Date | string;
  report: unknown;
  error: string | null;
  idea?: string | null;
  audience_raw?: string | null;
  completed_at?: Date | string | null;
}

interface ReportShape {
  sentiment_distribution?: { positive?: number };
  key_themes?: unknown[];
}

function toIso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

function rowToRun(row: RunRow): Run {
  const createdAt = toIso(row.created_at) ?? new Date().toISOString();
  const run: Run = {
    id: row.id,
    mode: row.mode,
    status: row.status,
    problem: row.problem,
    sampleSize: row.sample_size,
    interviewModel: row.interview_model ?? "haiku",
    createdAt,
  };

  if (row.idea) run.idea = row.idea;
  if (row.audience_raw) run.audienceRaw = row.audience_raw;
  const completedAt = toIso(row.completed_at);
  if (completedAt) run.completedAt = completedAt;

  if (row.status === "done" && row.report) {
    const report =
      typeof row.report === "string"
        ? (JSON.parse(row.report) as ReportShape)
        : (row.report as ReportShape);
    if (report.sentiment_distribution?.positive != null) {
      run.positivePct = Math.round(report.sentiment_distribution.positive * 100);
    }
    if (Array.isArray(report.key_themes)) {
      run.themeCount = report.key_themes.length;
    }
  }

  if (row.error) run.errorReason = row.error;

  return run;
}

export async function getUserRuns(userId: number): Promise<Run[]> {
  const { rows } = await db.query<RunRow>(
    `SELECT id, mode, status, problem, sample_size, interview_model,
            created_at, report, error
       FROM runs WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50;`,
    [userId]
  );
  return rows.map(rowToRun);
}

export async function getRun(id: string, userId: number): Promise<Run | null> {
  const { rows } = await db.query<RunRow>(
    `SELECT id, mode, status, problem, idea, audience_raw, sample_size,
            interview_model, created_at, completed_at, report, error
       FROM runs WHERE id = $1 AND user_id = $2;`,
    [id, userId]
  );
  if (rows.length === 0) return null;
  return rowToRun(rows[0]);
}

/* ---------- Server-side write helpers (used by the pipeline) ---------- */

export async function loadRunForPipeline(id: string): Promise<{
  id: string;
  user_id: number;
  mode: RunMode;
  status: RunStatus;
  problem: string;
  idea: string | null;
  audience_raw: string;
  sample_size: 10 | 30;
  interview_model: "haiku" | "sonnet";
} | null> {
  const { rows } = await db.query(
    `SELECT id, user_id, mode, status, problem, idea, audience_raw, sample_size,
            interview_model
       FROM runs WHERE id = $1;`,
    [id]
  );
  return rows[0] ?? null;
}

export async function updateRunStatus(id: string, status: RunStatus): Promise<void> {
  // Conditional: don't overwrite terminal states. This is how user-initiated
  // Stop wins — once a run is marked error/done, the orchestrator's
  // subsequent status updates are no-ops.
  await db.query(
    `UPDATE runs SET status = $1
       WHERE id = $2 AND status NOT IN ('done', 'error');`,
    [status, id]
  );
}

export async function saveAudienceAxes(id: string, axes: unknown): Promise<void> {
  await db.query(
    `UPDATE runs SET audience_axes = $1::jsonb WHERE id = $2;`,
    [JSON.stringify(axes), id]
  );
}

export async function savePersonas(id: string, personas: unknown[]): Promise<void> {
  await db.query(
    `UPDATE runs SET personas = $1::jsonb WHERE id = $2;`,
    [JSON.stringify(personas), id]
  );
}

export async function saveTranscripts(id: string, transcripts: unknown[]): Promise<void> {
  await db.query(
    `UPDATE runs SET transcripts = $1::jsonb WHERE id = $2;`,
    [JSON.stringify(transcripts), id]
  );
}

export async function markRunDone(id: string, report: unknown): Promise<void> {
  // No-op if user already stopped the run (status='error') or it's somehow
  // already done.
  await db.query(
    `UPDATE runs SET status = 'done', report = $1::jsonb, completed_at = now()
       WHERE id = $2 AND status NOT IN ('done', 'error');`,
    [JSON.stringify(report), id]
  );
}

export async function markRunError(id: string, message: string): Promise<void> {
  // First terminal status wins. If user stopped first, the orchestrator's
  // later error message is dropped (Stopped by you stays). If orchestrator
  // errored first, the user's later stop is also dropped (they don't see
  // the Stop button anymore anyway).
  await db.query(
    `UPDATE runs SET status = 'error', error = $1, completed_at = now()
       WHERE id = $2 AND status NOT IN ('done', 'error');`,
    [message.slice(0, 500), id]
  );
}

export async function deleteRun(id: string, userId: number): Promise<boolean> {
  const { rowCount } = await db.query(
    `DELETE FROM runs WHERE id = $1 AND user_id = $2;`,
    [id, userId]
  );
  return (rowCount ?? 0) > 0;
}

export async function getRunStatusLite(
  id: string,
  userId: number
): Promise<{ status: RunStatus; problem: string } | null> {
  const { rows } = await db.query<{ status: RunStatus; problem: string }>(
    `SELECT status, problem FROM runs WHERE id = $1 AND user_id = $2;`,
    [id, userId]
  );
  return rows[0] ?? null;
}

interface FullRunRow extends RunRow {
  personas: unknown;
}

export async function getRunWithReport(
  id: string,
  userId: number
): Promise<{ run: Run; report: unknown; personas: unknown } | null> {
  const { rows } = await db.query<FullRunRow>(
    `SELECT id, mode, status, problem, idea, audience_raw, sample_size,
            interview_model, created_at, completed_at, report, error, personas
       FROM runs WHERE id = $1 AND user_id = $2;`,
    [id, userId]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    run: rowToRun(row),
    report: row.report ?? null,
    personas: row.personas ?? null,
  };
}

const FREE_DAILY_LIMIT = 3;

export async function getDailyRateLimit(userId: number): Promise<RateLimit> {
  // Errored runs don't count — failures are usually our bug, not the user's.
  // Active in-flight runs and successful ones count normally.
  const { rows } = await db.query<{ used: string }>(
    `SELECT count(*)::text AS used FROM runs
       WHERE user_id = $1
         AND created_at > now() - interval '24 hours'
         AND status != 'error';`,
    [userId]
  );
  return { used: parseInt(rows[0]?.used ?? "0", 10), limit: FREE_DAILY_LIMIT };
}
