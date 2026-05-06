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

export type SampleSize = 10 | 30 | 100;

export interface Run {
  id: string;
  mode: RunMode;
  status: RunStatus;
  problem: string;
  sampleSize: SampleSize;
  createdAt: string;

  // Status-specific
  progressLabel?: string;
  progressCurrent?: number;
  progressTotal?: number;

  // Done
  positivePct?: number;
  themeCount?: number;

  // Error
  errorReason?: string;
}

export interface RateLimit {
  used: number;
  limit: number;
}
