import { db } from "./db";
import type { Run, RateLimit, RunMode, RunStatus, SampleSize } from "./types";

interface RunRow {
  id: string;
  mode: RunMode;
  status: RunStatus;
  problem: string;
  sample_size: SampleSize;
  created_at: Date | string;
  report: unknown;
  error: string | null;
}

interface ReportShape {
  sentiment_distribution?: { positive?: number };
  key_themes?: unknown[];
}

function rowToRun(row: RunRow): Run {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at;
  const run: Run = {
    id: row.id,
    mode: row.mode,
    status: row.status,
    problem: row.problem,
    sampleSize: row.sample_size,
    createdAt,
  };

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
    `SELECT id, mode, status, problem, sample_size, created_at, report, error
       FROM runs WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 50;`,
    [userId]
  );
  return rows.map(rowToRun);
}

const FREE_DAILY_LIMIT = 3;

export async function getDailyRateLimit(userId: number): Promise<RateLimit> {
  const { rows } = await db.query<{ used: string }>(
    `SELECT count(*)::text AS used FROM runs
       WHERE user_id = $1 AND created_at > now() - interval '24 hours';`,
    [userId]
  );
  return { used: parseInt(rows[0]?.used ?? "0", 10), limit: FREE_DAILY_LIMIT };
}
