import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ReportView } from "@/components/ReportView";
import { DashboardHeader } from "@/components/DashboardHeader";
import type { Report } from "@/lib/pipeline/synthesizer";
import type { Persona } from "@/lib/pipeline/personaGenerator";

// Dev-only preview of a run report — bypasses auth so I can verify rendering
// without going through Google sign-in cookies. 404s in production.

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function DevRunPreviewPage({ params }: PageProps) {
  if (process.env.NODE_ENV === "production") notFound();
  const { id } = await params;

  const { rows } = await db.query(
    `SELECT id, mode, status, problem, sample_size, created_at,
            completed_at, report, personas
       FROM runs WHERE id = $1;`,
    [id]
  );
  if (rows.length === 0) notFound();
  const row = rows[0];

  if (row.status !== "done" || !row.report) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <p className="text-muted">
          Run is in status &ldquo;{row.status}&rdquo; — no report to preview yet.
        </p>
      </main>
    );
  }

  const report = row.report as Report;
  const personas = (row.personas as Persona[] | null) ?? null;

  return (
    <>
      <DashboardHeader
        rateLimit={{ used: 0, limit: 3 }}
        user={{ name: "Dev Preview", initials: "DP" }}
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <div className="mb-6 rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-xs text-warn">
          Dev preview — auth bypassed. Visible to anyone in dev. 404s in prod.
        </div>
        <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          {row.mode}
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          {row.problem}
        </h1>
        <p className="mt-2 text-xs text-subtle">
          N={row.sample_size} · created {new Date(row.created_at).toLocaleString()}
          {row.completed_at && ` · completed ${new Date(row.completed_at).toLocaleString()}`}
        </p>
        <div className="mt-10">
          <ReportView report={report} personas={personas} runId={row.id} />
        </div>
      </main>
    </>
  );
}
