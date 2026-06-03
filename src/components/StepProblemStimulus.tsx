"use client";

import { MicButton } from "./MicButton";
import { ImageUpload, type UploadedImage } from "./ImageUpload";
import type { RunMode } from "@/lib/types";

interface Props {
  mode: RunMode;
  problem: string;
  idea: string;
  ideaTitle: string;
  designImages: UploadedImage[];
  designContext: string;
  onChange: (
    patch: Partial<{
      problem: string;
      idea: string;
      ideaTitle: string;
      designImages: UploadedImage[];
      designContext: string;
    }>
  ) => void;
}

export function StepProblemStimulus({
  mode,
  problem,
  idea,
  ideaTitle,
  designImages,
  designContext,
  onChange,
}: Props) {
  return (
    <div className="flex flex-col gap-7">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        Tell us about it
      </h2>

      {/* Problem statement — always first, drives grounding */}
      <div>
        <label htmlFor="problem" className="text-sm font-medium text-foreground">
          What problem are you solving? <span className="text-error">*</span>
        </label>
        <p className="mt-1 text-xs text-subtle">
          The more concrete, the better. This drives which Reddit and X posts
          we find to ground your personas in real human voices.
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

      {/* Stimulus — switches on mode */}
      {mode === "concept" ? (
        <>
          <div>
            <label htmlFor="idea" className="text-sm font-medium text-foreground">
              Describe your idea <span className="text-error">*</span>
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
        </>
      ) : (
        <>
          <div>
            <label className="text-sm font-medium text-foreground">
              Upload your designs <span className="text-error">*</span>
            </label>
            <p className="mt-1 text-xs text-subtle">
              Each persona will see all the screens and react. Up to 8 images.
            </p>
            <div className="mt-3">
              <ImageUpload
                images={designImages}
                onChange={(designImages) => onChange({ designImages })}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="design-context"
              className="text-sm font-medium text-foreground"
            >
              Context <span className="text-subtle">(optional)</span>
            </label>
            <p className="mt-1 text-xs text-subtle">
              What is this design? Where does it sit in the user flow? What
              should personas focus on?
            </p>
            <div className="mt-3 flex items-start gap-2">
              <textarea
                id="design-context"
                value={designContext}
                onChange={(e) => onChange({ designContext: e.target.value })}
                rows={3}
                placeholder="e.g. Onboarding flow for ADP+ — these are the first 5 screens after sign-up, before bank connection."
                className="flex-1 resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none focus:ring-1 focus:ring-accent"
              />
              <MicButton />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
