"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, ButtonLink } from "./Button";
import { StepMode } from "./StepMode";
import { StepProblemStimulus } from "./StepProblemStimulus";
import { StepAudienceSize } from "./StepAudienceSize";
import { createConceptRun, createUsabilityRun } from "@/lib/actions";
import type { UploadedImage } from "./ImageUpload";
import type { InterviewModel, RateLimit, RunMode, SampleSize } from "@/lib/types";

interface State {
  step: 1 | 2 | 3;
  mode: RunMode | null;
  problem: string;
  idea: string;
  ideaTitle: string;
  designImages: UploadedImage[];
  designContext: string;
  audience: string;
  sampleSize: SampleSize;
  interviewModel: InterviewModel;
}

interface Props {
  rateLimit: RateLimit;
}

export function NewTestForm({ rateLimit }: Props) {
  const atLimit = rateLimit.used >= rateLimit.limit;

  const [state, setState] = useState<State>({
    step: 1,
    mode: null,
    problem: "",
    idea: "",
    ideaTitle: "",
    designImages: [],
    designContext: "",
    audience: "",
    sampleSize: 10,
    interviewModel: "haiku",
  });
  const [isPending, startTransition] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));

  const canContinue = (() => {
    if (state.step === 1) return state.mode !== null;
    if (state.step === 2) {
      if (state.problem.trim().length === 0) return false;
      if (state.mode === "concept") return state.idea.trim().length > 0;
      if (state.mode === "usability") return state.designImages.length > 0;
    }
    if (state.step === 3) return state.audience.trim().length > 0 && !atLimit;
    return false;
  })();

  const handleContinue = () => {
    if (!canContinue) return;
    if (state.step < 3) {
      setState((s) => ({ ...s, step: (s.step + 1) as 2 | 3 }));
      return;
    }
    setSubmitError(null);
    startTransition(async () => {
      try {
        if (state.mode === "concept") {
          await createConceptRun({
            problem: state.problem,
            idea: state.idea,
            ideaTitle: state.ideaTitle || undefined,
            audience: state.audience,
            sampleSize: state.sampleSize,
            interviewModel: state.interviewModel,
          });
        } else if (state.mode === "usability") {
          await createUsabilityRun({
            problem: state.problem,
            designUrls: state.designImages.map((i) => i.url),
            designContext: state.designContext || undefined,
            audience: state.audience,
            sampleSize: state.sampleSize,
            interviewModel: state.interviewModel,
          });
        }
      } catch (err) {
        if (err instanceof Error && err.message !== "NEXT_REDIRECT") {
          setSubmitError(err.message);
        }
      }
    });
  };

  const handleBack = () => {
    if (state.step > 1) setState((s) => ({ ...s, step: (s.step - 1) as 1 | 2 }));
  };

  const progressPct = (state.step / 3) * 100;

  return (
    <>
      <header className="sticky top-0 z-10 w-full border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-6">
          <Link
            href="/"
            className="font-semibold tracking-tight text-foreground hover:text-foreground"
          >
            Litmus
          </Link>
          <div className="flex items-center gap-4">
            <span className="text-xs text-subtle tabular-nums">
              Step {state.step} of 3
            </span>
            <ButtonLink href="/" variant="ghost" size="sm">
              Cancel
            </ButtonLink>
          </div>
        </div>
        <div className="h-px w-full bg-border">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <div className="transition-opacity duration-200">
          {state.step === 1 && (
            <StepMode value={state.mode} onChange={(mode) => update({ mode })} />
          )}
          {state.step === 2 && state.mode && (
            <StepProblemStimulus
              mode={state.mode}
              problem={state.problem}
              idea={state.idea}
              ideaTitle={state.ideaTitle}
              designImages={state.designImages}
              designContext={state.designContext}
              onChange={update}
            />
          )}
          {state.step === 3 && (
            <StepAudienceSize
              audience={state.audience}
              sampleSize={state.sampleSize}
              interviewModel={state.interviewModel}
              onChange={update}
            />
          )}
        </div>

        {state.step === 3 && atLimit && (
          <div className="mt-6 rounded-md border border-warn/40 bg-warn/5 px-4 py-3 text-sm text-warn">
            You&apos;ve hit the free-tier daily limit ({rateLimit.used}/
            {rateLimit.limit} runs). It resets 24 hours after your earliest run
            today.
          </div>
        )}

        {submitError && (
          <div className="mt-6 rounded-md border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
            {submitError}
          </div>
        )}

        <div className="mt-10 flex items-center justify-between">
          {state.step > 1 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={handleBack}
              disabled={isPending}
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
              Back
            </Button>
          ) : (
            <div />
          )}

          <Button
            type="button"
            onClick={handleContinue}
            disabled={!canContinue || isPending}
          >
            {state.step < 3 ? (
              <>
                Continue
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </>
            ) : isPending ? (
              "Creating…"
            ) : (
              "Run Litmus test"
            )}
          </Button>
        </div>
      </main>
    </>
  );
}
