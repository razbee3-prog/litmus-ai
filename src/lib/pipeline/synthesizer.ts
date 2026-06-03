import { SONNET, callClaudeJson } from "./claude";
import { SYNTHESIZER } from "./prompts";
import type { ConceptTranscript } from "./interviewRunner";

export interface ReportQuote {
  text: string;
  persona_id: string;
}

export interface ReportFinding {
  label: string;
  summary: string;
  frequency: number;
  quote: ReportQuote;
}

export interface ReportTheme {
  theme: string;
  description: string;
  support_count: number;
  quotes: ReportQuote[];
}

export interface Report {
  headline_finding: string;
  executive_summary: string[];
  where_it_works: ReportFinding[];
  where_it_fails: ReportFinding[];
  key_themes: ReportTheme[];
  sentiment_distribution: { positive: number; neutral: number; negative: number };
  stance_breakdown: {
    sympathetic: { summary: string };
    neutral: { summary: string };
    contrarian: { summary: string };
  };
  willingness_signals: string;
  next_steps: string[];
  calibration_disclaimer: string;
}

const CALIBRATION_LABELS: Record<10 | 30, string> = {
  10: "directional gut check",
  30: "strong qualitative read above Nielsen saturation",
};

export async function synthesize(input: {
  problem: string;
  idea: string;
  audience: string;
  n: 10 | 30;
  transcripts: ConceptTranscript[];
}): Promise<Report> {
  return callClaudeJson<Report>({
    model: SONNET,
    system: SYNTHESIZER({
      n: input.n,
      problem: input.problem,
      idea: input.idea,
      audience: input.audience,
      calibration: CALIBRATION_LABELS[input.n],
      transcripts: input.transcripts,
    }),
    user: "Synthesize the report now.",
    // For N=10 the report is ~6-8k output tokens. For N=30 it's ~10-13k.
    // 18k for N=30 gives breathing room; both stay below Anthropic's
    // ~21k streaming-required threshold.
    maxTokens: input.n === 30 ? 18000 : 16000,
  });
}
