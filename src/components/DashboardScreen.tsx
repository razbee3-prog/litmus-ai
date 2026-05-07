import { DashboardHeader } from "./DashboardHeader";
import { RunCard } from "./RunCard";
import { EmptyState } from "./EmptyState";
import type { Run, RateLimit } from "@/lib/types";

interface Props {
  runs: Run[];
  rateLimit: RateLimit;
  user: { initials: string; name: string };
}

function isRunning(run: Run): boolean {
  return run.status !== "done" && run.status !== "error" && run.status !== "queued";
}

function sortRuns(runs: Run[]): Run[] {
  // Most recent first, but running cards pin to the top within the same date bucket
  const dateKey = (r: Run) => r.createdAt.slice(0, 10);
  return [...runs].sort((a, b) => {
    const ak = dateKey(a);
    const bk = dateKey(b);
    if (ak !== bk) return bk.localeCompare(ak);
    const aRunning = isRunning(a) ? 0 : 1;
    const bRunning = isRunning(b) ? 0 : 1;
    if (aRunning !== bRunning) return aRunning - bRunning;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function DashboardScreen({ runs, rateLimit, user }: Props) {
  const sorted = sortRuns(runs);
  const isEmpty = sorted.length === 0;

  return (
    <>
      <DashboardHeader rateLimit={rateLimit} user={user} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        {isEmpty ? (
          <EmptyState />
        ) : (
          <>
            <h1 className="mb-5 text-sm font-medium text-muted">Your tests</h1>
            <div className="flex flex-col gap-2">
              {sorted.map((run) => (
                <RunCard key={run.id} run={run} />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
