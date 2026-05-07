"use client";

import { cn } from "@/lib/cn";
import type { RunMode } from "@/lib/types";

interface Props {
  value: RunMode | null;
  onChange: (value: RunMode) => void;
}

export function StepMode({ value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-8">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        What kind of test?
      </h2>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => onChange("concept")}
          className={cn(
            "rounded-md border bg-surface p-5 text-left transition-colors",
            value === "concept"
              ? "border-accent"
              : "border-border hover:border-border-strong hover:bg-surface-hover"
          )}
        >
          <div className="text-base font-medium text-foreground">Test an idea</div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Concept testing — does this idea resonate with the people you&apos;re
            building for?
          </p>
        </button>

        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-md border border-border bg-surface p-5 text-left opacity-50"
        >
          <div className="flex items-center gap-2">
            <span className="text-base font-medium text-foreground">Test a design</span>
            <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-subtle">
              Soon
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Usability testing — show personas your screens and hear what
            they&apos;d do. Available in v1.
          </p>
        </button>
      </div>
    </div>
  );
}
