import type { Run, RateLimit } from "./types";

// Single sample test on the dashboard so the empty-but-not-quite-empty state is
// realistic. Sourced from a past ADP+ usability run we'd actually share with users.
export const MOCK_RUNS: Run[] = [
  {
    id: "r_adpplus_usability",
    mode: "usability",
    status: "done",
    problem: "Onboarding ADP+ for paycheck-to-paycheck workers",
    sampleSize: 10,
    interviewModel: "haiku",
    createdAt: "2026-04-29T14:00:00Z",
    positivePct: 32,
    themeCount: 6,
  },
];

export const MOCK_RATE_LIMIT: RateLimit = { used: 2, limit: 3 };

export const MOCK_USER = {
  name: "Raz Bhimani",
  initials: "RB",
};
