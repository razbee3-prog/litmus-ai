import Link from "next/link";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import type { Run, RunStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

function formatDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function StatusBadge({ run }: { run: Run }) {
  const isRunning =
    run.status !== "done" && run.status !== "error" && run.status !== "queued";
  if (run.status === "done") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-success">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
        Done
      </span>
    );
  }
  if (run.status === "error") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-error">
        <AlertCircle className="h-3.5 w-3.5" strokeWidth={2} />
        Error
      </span>
    );
  }
  if (isRunning) {
    const progress =
      run.progressCurrent != null && run.progressTotal != null
        ? `${run.progressCurrent}/${run.progressTotal}`
        : null;
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted">
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
        Running{progress ? ` ${progress}` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
      Queued
    </span>
  );
}

function MetricLine({ run }: { run: Run }) {
  if (run.status === "done") {
    return (
      <p className="text-xs text-subtle">
        N={run.sampleSize} · {run.positivePct}% positive · {run.themeCount}{" "}
        {run.themeCount === 1 ? "theme" : "themes"}
      </p>
    );
  }
  if (run.status === "error") {
    return (
      <p className="text-xs text-error/80">
        N={run.sampleSize} · {run.errorReason ?? "Run failed"}
      </p>
    );
  }
  return (
    <p className="text-xs text-subtle">
      N={run.sampleSize} · {run.progressLabel ?? "Preparing…"}
    </p>
  );
}

export function RunCard({ run }: { run: Run }) {
  return (
    <Link
      href={`/runs/${run.id}`}
      className={cn(
        "group block rounded-md border border-border bg-surface px-4 py-3.5 transition-colors",
        "hover:border-border-strong hover:bg-surface-hover"
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            {run.mode}
          </span>
          <StatusBadge run={run} />
        </div>
        <span className="text-xs text-subtle">{formatDate(run.createdAt)}</span>
      </div>
      <p className="mt-2 truncate text-[15px] text-foreground">
        {run.problem}
      </p>
      <div className="mt-1.5">
        <MetricLine run={run} />
      </div>
    </Link>
  );
}
