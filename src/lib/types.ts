export type RunMode = "concept" | "usability";

export type RunStatus =
  | "queued"
  | "parsing"
  | "grounding"
  | "generating"
  | "interviewing"
  | "synthesizing"
  | "done"
  | "error";

export type SampleSize = 10 | 30;
export type InterviewModel = "haiku" | "sonnet";

export interface Run {
  id: string;
  mode: RunMode;
  status: RunStatus;
  problem: string;
  sampleSize: SampleSize;
  interviewModel: InterviewModel;
  createdAt: string;

  // Stimulus (loaded for detail view, omitted from list view)
  idea?: string;
  audienceRaw?: string;

  // Status-specific
  progressLabel?: string;
  progressCurrent?: number;
  progressTotal?: number;

  // Done
  positivePct?: number;
  themeCount?: number;
  completedAt?: string;

  // Error
  errorReason?: string;
}

export interface RateLimit {
  used: number;
  limit: number;
}
