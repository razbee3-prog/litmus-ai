"use client";

import { cn } from "@/lib/cn";
import type { InterviewModel, SampleSize } from "@/lib/types";

interface Props {
  sampleSize: SampleSize;
  onSampleSizeChange: (v: SampleSize) => void;
  interviewModel: InterviewModel;
  onInterviewModelChange: (v: InterviewModel) => void;
}

// Cost rounded up slightly to give us margin. Times are real-world wall
// clock estimates including grounding + interviews + synthesis.
const COST_MATRIX: Record<SampleSize, Record<InterviewModel, { cost: string; time: string }>> = {
  10: {
    haiku: { cost: "~$0.10", time: "~1 min" },
    sonnet: { cost: "~$0.75", time: "~1.5 min" },
  },
  30: {
    haiku: { cost: "~$0.30", time: "~3 min" },
    sonnet: { cost: "~$2.10", time: "~4 min" },
  },
};

export function SampleSizePicker({
  sampleSize,
  onSampleSizeChange,
  interviewModel,
  onInterviewModelChange,
}: Props) {
  const current = COST_MATRIX[sampleSize][interviewModel];

  return (
    <div className="flex flex-col gap-6">
      {/* Sample size */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">
          Sample size <span className="text-error">*</span>
        </legend>
        <p className="mb-2 text-xs text-subtle">
          30 personas gives stronger qualitative coverage. 10 is a quick gut check.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <SampleSizeOption
            value={10}
            label="10 personas"
            tag="Quick scan"
            selected={sampleSize === 10}
            onClick={() => onSampleSizeChange(10)}
          />
          <SampleSizeOption
            value={30}
            label="30 personas"
            tag="Standard"
            selected={sampleSize === 30}
            onClick={() => onSampleSizeChange(30)}
          />
        </div>
      </fieldset>

      {/* Quality / interview model */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">
          Interview quality
        </legend>
        <p className="mb-2 text-xs text-subtle">
          Standard uses Claude Haiku — fast and cheap. Premium uses Claude
          Sonnet — noticeably richer responses, sharper contrarian voices,
          more specific quotes. Use Premium intentionally.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <QualityOption
            label="Standard"
            sublabel="Haiku · faster, cheaper"
            cost={COST_MATRIX[sampleSize].haiku.cost}
            time={COST_MATRIX[sampleSize].haiku.time}
            selected={interviewModel === "haiku"}
            onClick={() => onInterviewModelChange("haiku")}
          />
          <QualityOption
            label="Premium"
            sublabel="Sonnet · richer, more nuanced"
            cost={COST_MATRIX[sampleSize].sonnet.cost}
            time={COST_MATRIX[sampleSize].sonnet.time}
            selected={interviewModel === "sonnet"}
            onClick={() => onInterviewModelChange("sonnet")}
            highlight={interviewModel === "sonnet"}
          />
        </div>
      </fieldset>

      {/* Effective cost callout */}
      <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-muted">
        <strong className="text-foreground">This run:</strong>{" "}
        <span className="font-mono tabular-nums">{sampleSize}</span> personas ·{" "}
        {interviewModel === "sonnet" ? "Premium (Sonnet)" : "Standard (Haiku)"} ·{" "}
        <span className="font-mono tabular-nums">{current.cost}</span> ·{" "}
        <span className="font-mono tabular-nums">{current.time}</span>
      </div>
    </div>
  );
}

function SampleSizeOption({
  value,
  label,
  tag,
  selected,
  onClick,
}: {
  value: number;
  label: string;
  tag: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md border bg-surface p-4 text-left transition-colors",
        selected
          ? "border-accent"
          : "border-border hover:border-border-strong hover:bg-surface-hover"
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-base font-medium tabular-nums text-foreground">
          {value}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
          {tag}
        </span>
      </div>
      <p className="mt-1 text-sm text-foreground">{label}</p>
    </button>
  );
}

function QualityOption({
  label,
  sublabel,
  cost,
  time,
  selected,
  onClick,
  highlight,
}: {
  label: string;
  sublabel: string;
  cost: string;
  time: string;
  selected: boolean;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md border bg-surface p-4 text-left transition-colors",
        selected
          ? "border-accent"
          : "border-border hover:border-border-strong hover:bg-surface-hover"
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {highlight && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-accent">
            Premium
          </span>
        )}
      </div>
      <p className="mt-0.5 text-xs text-muted">{sublabel}</p>
      <p className="mt-2 font-mono text-[11px] tabular-nums text-subtle">
        {cost} · {time}
      </p>
    </button>
  );
}
