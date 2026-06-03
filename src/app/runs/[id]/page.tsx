import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, AlertCircle, Clock, RotateCcw, Trash2, Square } from "lucide-react";
import { auth } from "@/lib/auth";
import { getRunWithReport, getDailyRateLimit } from "@/lib/runs";
import { retryRun, stopRun, deleteRun } from "@/lib/actions";
import { DashboardHeader } from "@/components/DashboardHeader";
import { RunStatusPoller } from "@/components/RunStatusPoller";
import { ReportView } from "@/components/ReportView";
import { PipelineProgress } from "@/components/PipelineProgress";
import { Button } from "@/components/Button";
import type { Run, RunStatus } from "@/lib/types";
import type { Report } from "@/lib/pipeline/synthesizer";
import type { Persona } from "@/lib/pipeline/personaGenerator";

const STATUS_LABELS: Record<RunStatus, string> = {
  queued: "Queued",
  parsing: "Parsing your audience",
  grounding: "Pulling real voices from Reddit & X",
  generating: "Generating personas",
  interviewing: "Running interviews",
  synthesizing: "Synthesizing themes",
  done: "Done",
  error: "Error",
};

function getInitials(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const RUNNING_STATUSES = [
  "queued",
  "parsing",
  "grounding",
  "generating",
  "interviewing",
  "synthesizing",
] as const;

function StatusBlock({ run }: { run: Run }) {
  if (run.status === "done") {
    return (
      <div className="flex items-center gap-2 text-success">
        <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
        <span className="text-sm font-medium">Done</span>
      </div>
    );
  }
  if (run.status === "error") {
    return (
      <div className="flex items-center gap-2 text-error">
        <AlertCircle className="h-4 w-4" strokeWidth={2} />
        <span className="text-sm font-medium">Run failed</span>
      </div>
    );
  }
  if (run.status === "queued") {
    return (
      <div className="flex items-center gap-2 text-muted">
        <Clock className="h-4 w-4" strokeWidth={2} />
        <span className="text-sm font-medium">Queued</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 text-muted">
      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
      <span className="text-sm font-medium">{STATUS_LABELS[run.status]}…</span>
    </div>
  );
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";
// Retry triggers runConceptPipeline or runUsabilityPipeline via after(),
// which can take ~3 min for N=30. Vercel Pro caps at 300s.
export const maxDuration = 300;

export default async function RunDetailPage({ params }: PageProps) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const [data, rateLimit] = await Promise.all([
    getRunWithReport(id, userId),
    getDailyRateLimit(userId),
  ]);
  if (!data) notFound();

  const { run, report, personas } = data;
  const displayName = session.user.name ?? session.user.email ?? "You";
  const isRunning = (RUNNING_STATUSES as readonly string[]).includes(run.status);

  return (
    <>
      <DashboardHeader
        rateLimit={rateLimit}
        user={{ name: displayName, initials: getInitials(displayName) }}
      />
      <main className={`mx-auto w-full ${run.status === "done" ? "max-w-5xl" : "max-w-3xl"} flex-1 px-6 py-10`}>
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
            Back to dashboard
          </Link>

          {/* Stop button when in flight, Delete when done/error */}
          {isRunning ? (
            <form
              action={async () => {
                "use server";
                await stopRun(run.id);
              }}
            >
              <Button type="submit" variant="secondary" size="sm">
                <Square className="h-3 w-3" strokeWidth={2.5} />
                Stop
              </Button>
            </form>
          ) : (
            <form
              action={async () => {
                "use server";
                await deleteRun(run.id);
              }}
            >
              <Button type="submit" variant="ghost" size="sm">
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                Delete
              </Button>
            </form>
          )}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            {run.mode}
          </span>
          <StatusBlock run={run} />
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          {run.problem}
        </h1>

        <p className="mt-2 text-xs text-subtle">
          N={run.sampleSize} · created {new Date(run.createdAt).toLocaleString()}
          {run.completedAt && ` · completed ${new Date(run.completedAt).toLocaleString()}`}
        </p>

        {run.status === "done" && report ? (
          <div className="mt-10">
            <ReportView
              report={report as Report}
              personas={personas as Persona[] | null}
              runId={run.id}
            />
          </div>
        ) : run.status === "error" ? (
          <div className="mt-8 rounded-md border border-error/40 bg-error/5 p-6">
            <p className="text-sm text-foreground">
              {run.errorReason ?? "Run failed for an unknown reason."}
            </p>
            <form
              action={async () => {
                "use server";
                await retryRun(run.id);
              }}
              className="mt-4"
            >
              <Button type="submit" variant="secondary" size="sm">
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                Retry
              </Button>
            </form>
            <p className="mt-2 text-xs text-subtle">
              Reuses the same problem, idea, audience, and sample size. This run
              is excluded from your daily limit.
            </p>
          </div>
        ) : (
          <div className="mt-8">
            <PipelineProgress
              status={run.status}
              sampleSize={run.sampleSize}
              mode={run.mode}
              interviewModel={run.interviewModel}
              createdAt={run.createdAt}
            />
          </div>
        )}

        {(run.status !== "done" && run.status !== "error") && (
          <>
            {run.idea && (
              <section className="mt-8">
                <h2 className="text-sm font-medium text-muted">Idea</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {run.idea}
                </p>
              </section>
            )}
            {run.audienceRaw && (
              <section className="mt-6">
                <h2 className="text-sm font-medium text-muted">Audience</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {run.audienceRaw}
                </p>
              </section>
            )}
          </>
        )}

        {isRunning && <RunStatusPoller status={run.status} />}
      </main>
    </>
  );
}
