"use client";

import { MicButton } from "./MicButton";

interface Props {
  problem: string;
  idea: string;
  ideaTitle: string;
  onChange: (patch: Partial<{ problem: string; idea: string; ideaTitle: string }>) => void;
}

export function StepProblemStimulus({ problem, idea, ideaTitle, onChange }: Props) {
  return (
    <div className="flex flex-col gap-7">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        Tell us about it
      </h2>

      <div>
        <label htmlFor="problem" className="text-sm font-medium text-foreground">
          What problem are you solving?
        </label>
        <p className="mt-1 text-xs text-subtle">
          The more concrete, the better. This drives which Reddit and X posts we
          find to ground your personas.
        </p>
        <div className="mt-3 flex items-start gap-2">
          <textarea
            id="problem"
            value={problem}
            onChange={(e) => onChange({ problem: e.target.value })}
            rows={3}
            placeholder="e.g. Paycheck-to-paycheck workers can't see their real cash flow week to week"
            className="flex-1 resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <MicButton />
        </div>
      </div>

      <div>
        <label htmlFor="idea" className="text-sm font-medium text-foreground">
          Describe your idea
        </label>
        <p className="mt-1 text-xs text-subtle">
          What you&apos;re building, who it&apos;s for, and how it would work.
        </p>
        <div className="mt-3 flex items-start gap-2">
          <textarea
            id="idea"
            value={idea}
            onChange={(e) => onChange({ idea: e.target.value })}
            rows={6}
            placeholder="e.g. A weekly digest that shows your true 'available to spend' after upcoming bills, automatic from your linked accounts. Free, no advice — just the number."
            className="flex-1 resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <MicButton />
        </div>
      </div>

      <div>
        <label htmlFor="title" className="text-sm font-medium text-foreground">
          Title <span className="text-subtle">(optional)</span>
        </label>
        <input
          id="title"
          type="text"
          value={ideaTitle}
          onChange={(e) => onChange({ ideaTitle: e.target.value })}
          placeholder="e.g. Cash flow digest"
          className="mt-2 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </div>
    </div>
  );
}
