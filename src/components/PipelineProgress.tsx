import type { RunStatus } from "@/lib/types";

interface Props {
  status: RunStatus;
  sampleSize: number;
}

// Progress + explainer for each pipeline stage. Percentages mark the END
// of each stage so users see real movement when status flips. Explainers
// tie each stage back to the inputs the user submitted and the actual N.
function stageFor(status: RunStatus, n: number): { pct: number; label: string; detail: string } {
  switch (status) {
    case "queued":
      return {
        pct: 5,
        label: "Queued",
        detail: "Your test is in the queue. We'll start in a moment — usually within 5 seconds.",
      };
    case "parsing":
      return {
        pct: 15,
        label: "Reading your audience",
        detail:
          "Parsing your audience description into structured axes (geography, age, profession, life stage) so we can generate personas that match.",
      };
    case "grounding":
      return {
        pct: 35,
        label: "Searching Reddit and X for real voices",
        detail:
          "Using your problem statement and audience to find Reddit subreddits and X queries — pulling real posts and filtering for relevance. These become each persona's voice samples.",
      };
    case "generating":
      return {
        pct: 60,
        label: "Generating synthetic personas",
        detail:
          n === 30
            ? "Creating 30 diverse personas across 3 parallel batches. Each one gets 2–3 verbatim quotes from real Reddit/X posts as their authentic voice. Forced 33/33/33 split across sympathetic / neutral / contrarian stances."
            : "Creating 10 diverse personas spanning your audience. Each one gets 2–3 verbatim quotes from real Reddit/X posts as their authentic voice. Forced 33/33/33 split across sympathetic / neutral / contrarian stances.",
      };
    case "interviewing":
      return {
        pct: 85,
        label: "Interviewing each persona",
        detail: `All ${n} personas are answering the interview about your idea — in parallel, in character, using their grounded voice.`,
      };
    case "synthesizing":
      return {
        pct: 95,
        label: "Synthesizing the report",
        detail: `Aggregating all ${n} interview transcripts into a structured report — finding themes, surfacing contrarian voices, and pulling out the headline finding.`,
      };
    case "done":
      return { pct: 100, label: "Done", detail: "" };
    case "error":
      return { pct: 0, label: "Error", detail: "" };
  }
}

export function PipelineProgress({ status, sampleSize }: Props) {
  const stage = stageFor(status, sampleSize);
  return (
    <div className="rounded-md border border-border bg-surface p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-foreground">{stage.label}</h3>
        <span className="font-mono text-xs tabular-nums text-subtle">
          {stage.pct}%
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-background">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
          style={{ width: `${stage.pct}%` }}
        />
      </div>

      <p className="mt-4 text-sm leading-relaxed text-muted">{stage.detail}</p>

      <p className="mt-3 text-xs text-subtle">
        Status updates every few seconds. You can leave this page and come
        back — the run keeps going in the background.
      </p>
    </div>
  );
}
