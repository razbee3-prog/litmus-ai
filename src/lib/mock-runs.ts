import type { Run, RateLimit } from "./types";

export const MOCK_RUNS: Run[] = [
  {
    id: "r_8h3jk2",
    mode: "usability",
    status: "interviewing",
    problem: "First-time runners struggle to commit to a training plan",
    sampleSize: 30,
    createdAt: "2026-04-30T18:42:00Z",
    progressLabel: "Running interview 18 of 30",
    progressCurrent: 18,
    progressTotal: 30,
  },
  {
    id: "r_7g2hb1",
    mode: "concept",
    status: "done",
    problem: "Grad students drown in literature reviews and lose track of citations",
    sampleSize: 30,
    createdAt: "2026-04-30T11:08:00Z",
    positivePct: 73,
    themeCount: 4,
  },
  {
    id: "r_6f9aa0",
    mode: "concept",
    status: "done",
    problem: "ADHD adults forget to cancel subscriptions before they auto-renew",
    sampleSize: 10,
    createdAt: "2026-04-28T15:21:00Z",
    positivePct: 41,
    themeCount: 3,
  },
  {
    id: "r_5e1zz9",
    mode: "usability",
    status: "done",
    problem: "AI news subscribers can't keep up with daily volume",
    sampleSize: 30,
    createdAt: "2026-04-25T09:14:00Z",
    positivePct: 82,
    themeCount: 5,
  },
  {
    id: "r_4d0yy8",
    mode: "concept",
    status: "error",
    problem: "Small B2B teams want a lighter alternative to OKR software",
    sampleSize: 30,
    createdAt: "2026-04-22T20:55:00Z",
    errorReason: "Grounding fetch timed out",
  },
];

export const MOCK_RATE_LIMIT: RateLimit = { used: 2, limit: 3 };

export const MOCK_USER = {
  name: "Raz Bhimani",
  initials: "RB",
};
