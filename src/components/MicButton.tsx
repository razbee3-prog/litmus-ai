"use client";

import { Mic } from "lucide-react";
import { cn } from "@/lib/cn";

// Placeholder while Whisper transcription isn't wired yet. Renders the mic
// icon disabled with a tooltip-on-hover explaining the state. We'll swap
// this for a real recorder + /api/transcribe call later.
export function MicButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      disabled
      title="Voice input coming soon"
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-subtle transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      aria-label="Voice input (coming soon)"
    >
      <Mic className="h-3.5 w-3.5" strokeWidth={2} />
    </button>
  );
}
