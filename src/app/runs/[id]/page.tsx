import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, AlertCircle, Clock } from "lucide-react";
import { auth } from "@/lib/auth";
import { getRun, getDailyRateLimit } from "@/lib/runs";
import { DashboardHeader } from "@/components/DashboardHeader";
import { RunStatusPoller } from "@/components/RunStatusPoller";
import type { Run, RunStatus } from "@/lib/types";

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

const RUNNING_STATUSES = ["queued", "parsing", "grounding", "generating", "interviewing", "synthesizing"] as const;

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
        {run.errorReason && (
          <span className="text-sm text-muted">— {run.errorReason}</span>
        )}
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

function StatusBody({ run }: { run: Run }) {
  if (run.status === "done") {
    return (
      <div className="rounded-md border border-border bg-surface p-6">
        <p className="text-sm text-muted">
          The report renderer ships in the next batch. The run is complete and
          its data is saved.
        </p>
      </div>
    );
  }
  if (run.status === "error") {
    return (
      <div className="rounded-md border border-error/40 bg-error/5 p-6">
        <p className="text-sm text-foreground">
          {run.errorReason ?? "Run failed for an unknown reason."}
        </p>
      </div>
    );
  }
  // queued / running — show pipeline progress
  return (
    <div className="rounded-md border border-border bg-surface p-6">
      <p className="text-sm text-foreground">{STATUS_LABELS[run.status]}…</p>
      <p className="mt-2 text-xs text-subtle">
        Status updates every few seconds. You can leave this page and come back —
        the run keeps going in the background.
      </p>
    </div>
  );
}

interface PageProps {
  params: Promise<{ id: string }>;
}

// Allow long-running cache reads while a pipeline is in flight; the polling
// useEffect refetches every 3s.
export const dynamic = "force-dynamic";

export default async function RunDetailPage({ params }: PageProps) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const [run, rateLimit] = await Promise.all([
    getRun(id, userId),
    getDailyRateLimit(userId),
  ]);
  if (!run) notFound();

  const displayName = session.user.name ?? session.user.email ?? "You";
  const isRunning = (RUNNING_STATUSES as readonly string[]).includes(run.status);

  return (
    <>
      <DashboardHeader
        rateLimit={rateLimit}
        user={{ name: displayName, initials: getInitials(displayName) }}
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
          Back to dashboard
        </Link>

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

        <div className="mt-8">
          <StatusBody run={run} />
        </div>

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

        {isRunning && <RunStatusPoller status={run.status} />}
      </main>
    </>
  );
}
