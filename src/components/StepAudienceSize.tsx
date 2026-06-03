"use client";

import { MicButton } from "./MicButton";
import { SampleSizePicker } from "./SampleSizePicker";
import type { InterviewModel, SampleSize } from "@/lib/types";

interface Props {
  audience: string;
  sampleSize: SampleSize;
  interviewModel: InterviewModel;
  onChange: (
    patch: Partial<{
      audience: string;
      sampleSize: SampleSize;
      interviewModel: InterviewModel;
    }>
  ) => void;
}

export function StepAudienceSize({
  audience,
  sampleSize,
  interviewModel,
  onChange,
}: Props) {
  return (
    <div className="flex flex-col gap-7">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        Who&apos;s your audience?
      </h2>

      <div>
        <label htmlFor="audience" className="text-sm font-medium text-foreground">
          Describe them <span className="text-error">*</span>
        </label>
        <p className="mt-1 text-xs text-subtle">
          Demographics, behaviors, life stage, anything that shapes how they
          think about this problem. We use this in two places: (1) to generate
          synthetic personas matching your audience, and (2) to scan Reddit and
          X for posts from real people in this audience — those posts become
          each persona&apos;s authentic voice.
        </p>
        <div className="mt-3 flex items-start gap-2">
          <textarea
            id="audience"
            value={audience}
            onChange={(e) => onChange({ audience: e.target.value })}
            rows={5}
            placeholder="e.g. US workers, ages 22-45, paycheck-to-paycheck, mix of W-2 and gig income, smartphone-first"
            className="flex-1 resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <MicButton />
        </div>
      </div>

      <SampleSizePicker
        sampleSize={sampleSize}
        onSampleSizeChange={(v) => onChange({ sampleSize: v })}
        interviewModel={interviewModel}
        onInterviewModelChange={(v) => onChange({ interviewModel: v })}
      />
    </div>
  );
}
