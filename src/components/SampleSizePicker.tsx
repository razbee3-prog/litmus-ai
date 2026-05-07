"use client";

import { cn } from "@/lib/cn";
import type { SampleSize } from "@/lib/types";

interface Props {
  value: SampleSize;
  onChange: (value: SampleSize) => void;
}

interface Option {
  value: SampleSize;
  label: string;
  cost: string;
  latency: string;
}

const OPTIONS: Option[] = [
  { value: 10, label: "Quick scan", cost: "~$0.10", latency: "30s" },
  { value: 30, label: "Standard", cost: "~$0.30", latency: "90s" },
  { value: 100, label: "Deep dive", cost: "~$1.00", latency: "3min" },
];

export function SampleSizePicker({ value, onChange }: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-foreground">How many personas?</legend>
      <p className="mb-2 text-xs text-subtle">
        30 is comfortably above qualitative saturation. 100 approaches quantitative
        reliability for sentiment.
      </p>
      <div className="flex flex-col gap-1.5">
        {OPTIONS.map((opt) => {
          const selected = value === opt.value;
          return (
            <label
              key={opt.value}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-md border bg-surface px-4 py-3 transition-colors",
                selected
                  ? "border-accent"
                  : "border-border hover:border-border-strong hover:bg-surface-hover"
              )}
            >
              <input
                type="radio"
                name="sample-size"
                value={opt.value}
                checked={selected}
                onChange={() => onChange(opt.value)}
                className="sr-only"
              />
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                  selected ? "border-accent" : "border-border-strong"
                )}
              >
                {selected && <span className="h-2 w-2 rounded-full bg-accent" />}
              </span>
              <span className="flex-1">
                <span className="font-mono text-sm tabular-nums text-foreground">
                  {opt.value}
                </span>
                <span className="ml-3 text-sm text-foreground">{opt.label}</span>
              </span>
              <span className="text-xs text-subtle">
                {opt.cost} · {opt.latency}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
