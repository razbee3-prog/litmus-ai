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
        What kind of test? <span className="text-error">*</span>
      </h2>

      <div className="grid gap-3 sm:grid-cols-2">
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
            Concept testing — describe your idea in words and hear if it
            resonates with your target audience.
          </p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-subtle">
            Text only — no image uploads
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChange("usability")}
          className={cn(
            "rounded-md border bg-surface p-5 text-left transition-colors",
            value === "usability"
              ? "border-accent"
              : "border-border hover:border-border-strong hover:bg-surface-hover"
          )}
        >
          <div className="text-base font-medium text-foreground">Test a design</div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Usability testing — upload your screens and hear what personas would
            do, where they&apos;d get stuck, what would feel off.
          </p>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-subtle">
            Upload up to 8 design images
          </p>
        </button>
      </div>
    </div>
  );
}
