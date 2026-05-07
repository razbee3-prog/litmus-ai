"use client";

import type { SampleSize } from "@/lib/types";

// v0: only N=10 is exposed. The picker is informational rather than
// interactive so the UI is honest about the lack of choice. We keep the
// component + props so re-adding sizes later is just a 2-row change.
//
// eslint-disable-next-line @typescript-eslint/no-unused-vars
interface Props {
  value: SampleSize;
  onChange: (value: SampleSize) => void;
}

export function SampleSizePicker(_props: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-foreground">Sample size</legend>
      <p className="mb-2 text-xs text-subtle">
        10 personas. Comfortably above Nielsen&apos;s 5-user rule for qualitative
        saturation.
      </p>
      <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-4 py-3">
        <span className="font-mono text-sm tabular-nums text-foreground">10</span>
        <span className="text-sm text-foreground">Quick scan</span>
        <span className="ml-auto text-xs text-subtle">~$0.10 · 1 min</span>
      </div>
    </fieldset>
  );
}
