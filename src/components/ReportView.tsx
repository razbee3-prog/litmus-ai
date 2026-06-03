import Link from "next/link";
import { Sparkles, AlertTriangle, MessageCircle } from "lucide-react";
import type { Report } from "@/lib/pipeline/synthesizer";
import type { Persona } from "@/lib/pipeline/personaGenerator";
import { cn } from "@/lib/cn";

interface Props {
  report: Report;
  personas: Persona[] | null;
  runId: string;
}

export function ReportView({ report, personas, runId }: Props) {
  const sentiment = report.sentiment_distribution;
  const headlineTone: "positive" | "negative" | "neutral" =
    sentiment.positive > sentiment.negative + 0.05
      ? "positive"
      : sentiment.negative > sentiment.positive + 0.05
        ? "negative"
        : "neutral";

  return (
    <div className="flex flex-col gap-12">
      {/* 1. Headline finding — bar color reflects majority sentiment */}
      <HeadlineFinding text={report.headline_finding} tone={headlineTone} />

      {/* Quote provenance explainer */}
      <div className="-mt-8 rounded-md border border-border bg-surface px-4 py-2.5 text-xs text-muted">
        <span className="font-medium text-foreground">About the quotes below:</span>{" "}
        Every quote in this report comes from the simulated interviews with your
        10 synthetic personas. Each persona was given 2–3 verbatim quotes from
        real Reddit and X posts as voice samples before being interviewed —
        click any persona to see their grounding sources.
      </div>

      {/* 2. Executive summary */}
      <Section title="Executive summary">
        <ol className="flex flex-col gap-3">
          {report.executive_summary.map((bullet, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-foreground">
              <span className="font-mono text-[12px] tabular-nums text-subtle">{i + 1}.</span>
              <span>{bullet}</span>
            </li>
          ))}
        </ol>
      </Section>

      {/* 3. Personas grid (moved up from bottom per request) */}
      {personas && personas.length > 0 && (
        <Section title={`The ${personas.length} personas`}>
          <p className="mb-3 text-xs text-subtle">
            Each persona was generated to match your audience and grounded in
            real online voices. Click any persona to see their voice samples
            (with source URLs) or continue the conversation.
          </p>
          <PersonaGrid personas={personas} runId={runId} />
        </Section>
      )}

      {/* 4. Sentiment distribution */}
      <Section title="Sentiment">
        <SentimentBar dist={report.sentiment_distribution} />
      </Section>

      {/* 4a. Where it works */}
      <Section
        title="Where it works"
        kind="success"
        icon={<Sparkles className="h-3.5 w-3.5" strokeWidth={2} />}
      >
        <FindingList findings={report.where_it_works} kind="success" runId={runId} />
      </Section>

      {/* 4b. Where it fails */}
      <Section
        title="Where it fails"
        kind="warn"
        icon={<AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />}
      >
        <FindingList findings={report.where_it_fails} kind="warn" runId={runId} />
      </Section>

      {/* 5. Key themes */}
      <Section title="Key themes">
        <ThemeList themes={report.key_themes} runId={runId} />
      </Section>

      {/* 6. Stance breakdown */}
      <Section title="By stance">
        <StanceBreakdown stance={report.stance_breakdown} />
      </Section>

      {/* 7. Willingness signals */}
      {report.willingness_signals && (
        <Section title="Willingness to switch">
          <p className="text-[15px] leading-relaxed text-foreground">
            {report.willingness_signals}
          </p>
        </Section>
      )}

      {/* 8. Next steps */}
      <Section title="Next steps">
        <ol className="flex flex-col gap-3">
          {report.next_steps.map((step, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-foreground">
              <span className="font-mono text-[12px] tabular-nums text-subtle">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Section>

      {/* 10. Calibration disclaimer */}
      <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-subtle">
        {report.calibration_disclaimer}
      </div>
    </div>
  );
}

/* ---------------- Sub-components ---------------- */

function HeadlineFinding({
  text,
  tone,
}: {
  text: string;
  tone: "positive" | "negative" | "neutral";
}) {
  // Bar color reflects how the test landed in aggregate. Green = majority
  // positive, red = majority negative, muted = mixed/neutral. The label
  // matches so users can read the bar at a glance.
  const palette = {
    positive: { border: "border-l-success", label: "text-success", title: "Mostly positive" },
    negative: { border: "border-l-error", label: "text-error", title: "Mostly negative" },
    neutral: { border: "border-l-subtle", label: "text-subtle", title: "Mixed reception" },
  }[tone];
  return (
    <div className={cn(
      "rounded-md border border-border border-l-2 bg-surface p-6",
      palette.border
    )}>
      <div className={cn("font-mono text-[10px] uppercase tracking-wider", palette.label)}>
        Headline finding · {palette.title}
      </div>
      <p className="mt-3 text-xl leading-relaxed text-foreground sm:text-[22px]">
        {text}
      </p>
    </div>
  );
}

function Section({
  title,
  children,
  kind,
  icon,
}: {
  title: string;
  children: React.ReactNode;
  kind?: "success" | "warn";
  icon?: React.ReactNode;
}) {
  const titleColor =
    kind === "success" ? "text-success" : kind === "warn" ? "text-warn" : "text-foreground";
  return (
    <section>
      <h2 className={cn("mb-4 flex items-center gap-2 text-sm font-medium", titleColor)}>
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function SentimentBar({
  dist,
}: {
  dist: { positive: number; neutral: number; negative: number };
}) {
  const total = dist.positive + dist.neutral + dist.negative || 1;
  const pos = (dist.positive / total) * 100;
  const neu = (dist.neutral / total) * 100;
  const neg = (dist.negative / total) * 100;
  const fmt = (n: number) => `${Math.round(n)}%`;
  return (
    <div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface">
        <div className="h-full bg-success" style={{ width: `${pos}%` }} />
        <div className="h-full bg-subtle/30" style={{ width: `${neu}%` }} />
        <div className="h-full bg-error" style={{ width: `${neg}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>
          <span className="text-success">●</span> Positive {fmt(pos)}
        </span>
        <span>
          <span className="text-subtle">●</span> Neutral {fmt(neu)}
        </span>
        <span>
          <span className="text-error">●</span> Negative {fmt(neg)}
        </span>
      </div>
    </div>
  );
}

function FindingList({
  findings,
  kind,
  runId,
}: {
  findings: { label: string; summary: string; frequency: number; quote: { text: string; persona_id: string } }[];
  kind: "success" | "warn";
  runId: string;
}) {
  const borderColor = kind === "success" ? "border-l-success" : "border-l-warn";
  return (
    <div className="flex flex-col gap-3">
      {findings.map((f, i) => (
        <div
          key={i}
          className={cn(
            "rounded-md border border-border border-l-2 bg-surface p-4",
            borderColor
          )}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-medium text-foreground">{f.label}</h3>
            <span className="text-xs text-subtle tabular-nums">
              {f.frequency} mention{f.frequency === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">{f.summary}</p>
          <Quote text={f.quote.text} personaId={f.quote.persona_id} runId={runId} />
        </div>
      ))}
    </div>
  );
}

function ThemeList({
  themes,
  runId,
}: {
  themes: { theme: string; description: string; support_count: number; quotes: { text: string; persona_id: string }[] }[];
  runId: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      {themes.map((t, i) => (
        <div key={i} className="rounded-md border border-border bg-surface p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-medium text-foreground">{t.theme}</h3>
            <span className="text-xs text-subtle tabular-nums">
              {t.support_count} mention{t.support_count === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t.description}</p>
          {t.quotes.length > 0 && (
            <div className="mt-3 flex flex-col gap-2">
              {t.quotes.slice(0, 3).map((q, j) => (
                <Quote key={j} text={q.text} personaId={q.persona_id} runId={runId} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Quote({
  text,
  personaId,
  runId,
}: {
  text: string;
  personaId: string;
  runId: string;
}) {
  return (
    <blockquote className="mt-3 rounded-r border-l-2 border-accent/40 bg-accent/[0.04] px-3 py-2">
      <p className="font-mono text-[13px] italic leading-relaxed text-foreground">
        &ldquo;{text}&rdquo;
      </p>
      <Link
        href={`/persona/${runId}/${personaId}`}
        className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-subtle transition-colors hover:text-accent"
      >
        — {personaId}
        <MessageCircle className="h-2.5 w-2.5" strokeWidth={2} />
      </Link>
    </blockquote>
  );
}

function StanceBreakdown({
  stance,
}: {
  stance: {
    sympathetic: { summary: string };
    neutral: { summary: string };
    contrarian: { summary: string };
  };
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {(
        [
          ["Sympathetic", stance.sympathetic.summary, "border-l-success"],
          ["Neutral", stance.neutral.summary, "border-l-subtle"],
          ["Contrarian", stance.contrarian.summary, "border-l-warn"],
        ] as const
      ).map(([label, summary, border]) => (
        <div
          key={label}
          className={cn(
            "rounded-md border border-border border-l-2 bg-surface p-4",
            border
          )}
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
            {label}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-foreground">{summary}</p>
        </div>
      ))}
    </div>
  );
}

function PersonaGrid({
  personas,
  runId,
}: {
  personas: Persona[];
  runId: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {personas.map((p) => (
        <Link
          key={p.id}
          href={`/persona/${runId}/${p.id}`}
          className="group flex items-start gap-3 rounded-md border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-hover"
        >
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums",
              p.stance === "sympathetic"
                ? "border-success/40 text-success"
                : p.stance === "contrarian"
                ? "border-warn/40 text-warn"
                : "border-border-strong text-muted"
            )}
          >
            {p.id.replace("p", "")}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-foreground">
                {p.name}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                {p.stance}
              </span>
            </div>
            <p className="truncate text-xs text-muted">
              {p.age} · {p.location} · {p.occupation}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
