// Recover a run stuck at status='synthesizing'. Runs just the synthesis step
// against the existing personas/transcripts in the DB, saves the report,
// marks done. No Vercel timeout because we run locally.
//
// Usage: node --env-file=.env.local scripts/resume-synthesis.mjs <run-id>

import { Client } from "pg";
import Anthropic from "@anthropic-ai/sdk";

const runId = process.argv[2];
if (!runId) {
  console.error("Usage: node scripts/resume-synthesis.mjs <run-id>");
  process.exit(1);
}

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("ANTHROPIC_API_KEY missing");
  process.exit(1);
}

const c = new Client({ connectionString: process.env.DATABASE_URL });
await c.connect();

const { rows } = await c.query(
  `SELECT problem, idea, audience_raw, sample_size, transcripts, status
     FROM runs WHERE id = $1`,
  [runId]
);
const run = rows[0];
if (!run) {
  console.error("Run not found");
  process.exit(1);
}
if (!run.transcripts || run.transcripts.length === 0) {
  console.error("Run has no transcripts to synthesize");
  process.exit(1);
}

const n = run.sample_size;
const calibration = n === 30
  ? "strong qualitative read above Nielsen saturation"
  : "directional gut check";

const system = `You synthesize ${n} synthetic-participant interview transcripts into an actionable Litmus AI report.

PROBLEM: ${run.problem}
IDEA: ${run.idea}
AUDIENCE: ${run.audience_raw}
SAMPLE SIZE: ${n} personas (calibration: ${calibration})

INTERVIEW TRANSCRIPTS (JSON array):
${JSON.stringify(run.transcripts)}

Produce a JSON report:
{
  "headline_finding": "One sentence — the most important takeaway, prioritized for a builder skimming for 10 seconds",
  "executive_summary": ["5 prioritized one-line takeaways, most important first"],
  "where_it_works": [{"label": "...", "summary": "1-2 sentences", "frequency": 12, "quote": {"text": "...", "persona_id": "p3"}}],
  "where_it_fails": [{"label": "...", "summary": "1-2 sentences", "frequency": 8, "quote": {"text": "...", "persona_id": "p7"}}],
  "key_themes": [{"theme": "label", "description": "1-2 sentences", "support_count": 12, "quotes": [{"text": "...", "persona_id": "p3"}]}],
  "sentiment_distribution": {"positive": 0.0-1.0, "neutral": 0.0-1.0, "negative": 0.0-1.0},
  "stance_breakdown": {"sympathetic": {"summary": "..."}, "neutral": {"summary": "..."}, "contrarian": {"summary": "..."}},
  "willingness_signals": "1-paragraph read on willingness/adoption/payment if applicable",
  "next_steps": ["3-5 concrete validation steps the user should take in the real world"],
  "calibration_disclaimer": "1-2 sentence honest framing of what ${n} synthetic personas can and cannot tell you"
}

Surface contrarian voices in where_it_fails even if they're a minority. Every quote must include a real persona_id. Return ONLY valid JSON, no markdown fences.`;

console.log(`Synthesizing ${n} transcripts for run ${runId}...`);
const t0 = Date.now();

const claude = new Anthropic({ apiKey });
const response = await claude.messages.create({
  model: "claude-sonnet-4-5-20250929",
  max_tokens: n === 30 ? 18000 : 16000,
  system,
  messages: [{ role: "user", content: "Synthesize the report now." }],
});

const elapsed = Math.round((Date.now() - t0) / 1000);
console.log(`Sonnet returned in ${elapsed}s. stop_reason=${response.stop_reason}`);

if (response.stop_reason === "max_tokens") {
  console.error("Output truncated. Need to retry with higher max_tokens.");
  process.exit(1);
}

const block = response.content[0];
let text = block.type === "text" ? block.text.trim() : "";

// Save raw response so we can recover if parsing fails
import("node:fs").then((fs) =>
  fs.writeFileSync(`/tmp/resume-${runId}-raw.txt`, text)
);

// Strip code fence (handles ```json, ```, plain "json" prefix variants)
if (text.startsWith("```")) {
  const firstNewline = text.indexOf("\n");
  text = firstNewline > -1 ? text.slice(firstNewline + 1) : text.slice(3);
  if (text.endsWith("```")) text = text.slice(0, -3);
  text = text.trim();
}
// Some Sonnet outputs prefix with bare "json\n" without the fence
if (text.startsWith("json\n") || text.startsWith("json\r\n")) {
  text = text.replace(/^json\r?\n/, "");
}

let report;
try {
  report = JSON.parse(text);
} catch (err) {
  console.error("JSON parse failed:", err.message);
  console.error("Raw output:", text.slice(0, 500));
  process.exit(1);
}

console.log(`Parsed report. Headline: ${report.headline_finding?.slice(0, 100)}...`);
console.log(`Updating run row...`);

await c.query(
  `UPDATE runs SET status = 'done', report = $1::jsonb, completed_at = now()
     WHERE id = $2 AND status NOT IN ('done', 'error');`,
  [JSON.stringify(report), runId]
);

console.log(`✓ Run ${runId} recovered. View at /runs/${runId}`);

await c.end();
