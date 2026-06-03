import Link from "next/link";
import { Sparkles, AlertTriangle, MessageCircle, ArrowDown } from "lucide-react";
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
    <div className="flex flex-col gap-10">
      {/* ─── ABOVE THE FOLD ─── */}

      {/* 1. Headline finding (full width, big) */}
      <HeadlineFinding text={report.headline_finding} tone={headlineTone} />

      {/* 2. Sentiment gauge (under headline, prominent) */}
      <SentimentGauge dist={report.sentiment_distribution} />

      {/* 3. Personas at a glance */}
      {personas && personas.length > 0 && (
        <PersonasAtAGlance personas={personas} />
      )}

      {/* ─── BELOW THE FOLD ─── */}

      {/* 4. Executive summary */}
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

      {/* 5. What's working vs what can be better — side by side */}
      <WorksVsFailsTable
        worksItems={report.where_it_works}
        failsItems={report.where_it_fails}
        runId={runId}
      />

      {/* 6. Quote provenance disclaimer (under the comparison table) */}
      <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-muted">
        <span className="font-medium text-foreground">About the quotes above:</span>{" "}
        Every quote comes from the simulated interviews with your {personas?.length ?? "synthetic"} personas. Each
        persona was given 2–3 verbatim quotes from real Reddit and X posts as
        voice samples before being interviewed — click any persona&apos;s ID to
        see their grounding sources.
      </div>

      {/* 7. Key themes */}
      <Section title="Key themes">
        <ThemeList themes={report.key_themes} runId={runId} />
      </Section>

      {/* 8. Stance breakdown */}
      <Section title="By stance">
        <StanceBreakdown stance={report.stance_breakdown} />
      </Section>

      {/* 9. Willingness signals */}
      {report.willingness_signals && (
        <Section title="Willingness to switch">
          <p className="text-[15px] leading-relaxed text-foreground">
            {report.willingness_signals}
          </p>
        </Section>
      )}

      {/* 10. Next steps */}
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

      {/* 11. Full persona profiles — anchor target for the "View details" link
              in the PersonasAtAGlance card up top */}
      {personas && personas.length > 0 && (
        <section id="all-personas" className="scroll-mt-20">
          <h2 className="mb-4 text-sm font-medium text-foreground">
            All {personas.length} personas
          </h2>
          <p className="mb-3 text-xs text-subtle">
            Each persona was generated to match your audience and grounded in
            real online voices. Click any persona to see their voice samples
            (with source URLs) or continue the conversation.
          </p>
          <PersonaGrid personas={personas} runId={runId} />
        </section>
      )}

      {/* 12. Calibration disclaimer */}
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
  const palette = {
    positive: { border: "border-l-success", label: "text-success", title: "Mostly positive" },
    negative: { border: "border-l-error", label: "text-error", title: "Mostly negative" },
    neutral: { border: "border-l-subtle", label: "text-subtle", title: "Mixed reception" },
  }[tone];
  return (
    <div className={cn(
      "rounded-md border border-border border-l-4 bg-surface p-8",
      palette.border
    )}>
      <div className={cn("font-mono text-[10px] uppercase tracking-wider", palette.label)}>
        Headline finding · {palette.title}
      </div>
      <p className="mt-4 text-2xl font-medium leading-snug text-foreground sm:text-[26px]">
        {text}
      </p>
    </div>
  );
}

function SentimentGauge({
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
    <div className="rounded-md border border-border bg-surface p-6">
      <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
        Sentiment
      </div>
      <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-background">
        <div className="h-full bg-success" style={{ width: `${pos}%` }} />
        <div className="h-full bg-subtle/30" style={{ width: `${neu}%` }} />
        <div className="h-full bg-error" style={{ width: `${neg}%` }} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
        <div>
          <div className="font-mono text-2xl tabular-nums text-success">{fmt(pos)}</div>
          <div className="text-xs text-muted">Positive</div>
        </div>
        <div>
          <div className="font-mono text-2xl tabular-nums text-foreground">{fmt(neu)}</div>
          <div className="text-xs text-muted">Neutral</div>
        </div>
        <div>
          <div className="font-mono text-2xl tabular-nums text-error">{fmt(neg)}</div>
          <div className="text-xs text-muted">Negative</div>
        </div>
      </div>
    </div>
  );
}

function PersonasAtAGlance({ personas }: { personas: Persona[] }) {
  const counts = {
    sympathetic: personas.filter((p) => p.stance === "sympathetic").length,
    neutral: personas.filter((p) => p.stance === "neutral").length,
    contrarian: personas.filter((p) => p.stance === "contrarian").length,
  };
  return (
    <div className="rounded-md border border-border bg-surface p-6">
      <div className="flex items-baseline justify-between gap-4">
        <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
          Personas
        </div>
        <a
          href="#all-personas"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent transition-colors hover:text-accent-hover"
        >
          View details
          <ArrowDown className="h-3 w-3" strokeWidth={2} />
        </a>
      </div>
      <div className="mt-2 flex items-baseline gap-3">
        <span className="font-mono text-3xl tabular-nums text-foreground">
          {personas.length}
        </span>
        <span className="text-sm text-muted">synthetic users</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-xs sm:text-sm">
        <StanceStat label="Sympathetic" count={counts.sympathetic} color="text-success" />
        <StanceStat label="Neutral" count={counts.neutral} color="text-foreground" />
        <StanceStat label="Contrarian" count={counts.contrarian} color="text-warn" />
      </div>
      <p className="mt-4 text-xs text-subtle">
        Each persona&apos;s voice was grounded in real Reddit and X posts about
        your problem space.
      </p>
    </div>
  );
}

function StanceStat({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="rounded-md border border-border px-3 py-2.5">
      <div className={cn("font-mono text-lg tabular-nums", color)}>{count}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-4 text-sm font-medium text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function WorksVsFailsTable({
  worksItems,
  failsItems,
  runId,
}: {
  worksItems: { label: string; summary: string; frequency: number; quote: { text: string; persona_id: string } }[];
  failsItems: { label: string; summary: string; frequency: number; quote: { text: string; persona_id: string } }[];
  runId: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-0 md:overflow-hidden md:rounded-md md:border md:border-border">
      {/* What's working column */}
      <div className="md:border-r md:border-border">
        <div className="flex items-center gap-2 bg-success/[0.06] px-5 py-3 border-l-2 border-l-success md:border-l-0 md:border-b md:border-border md:border-l-2">
          <Sparkles className="h-3.5 w-3.5 text-success" strokeWidth={2} />
          <h3 className="text-sm font-medium text-success">What&apos;s working well</h3>
        </div>
        <div className="flex flex-col divide-y divide-border">
          {worksItems.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">No clear strengths surfaced.</p>
          ) : (
            worksItems.map((f, i) => (
              <FindingRow key={i} f={f} kind="success" runId={runId} />
            ))
          )}
        </div>
      </div>

      {/* What can be better column */}
      <div>
        <div className="flex items-center gap-2 bg-warn/[0.06] px-5 py-3 border-l-2 border-l-warn md:border-l-0 md:border-b md:border-border md:border-l-2">
          <AlertTriangle className="h-3.5 w-3.5 text-warn" strokeWidth={2} />
          <h3 className="text-sm font-medium text-warn">What can be better</h3>
        </div>
        <div className="flex flex-col divide-y divide-border">
          {failsItems.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">No clear issues surfaced.</p>
          ) : (
            failsItems.map((f, i) => (
              <FindingRow key={i} f={f} kind="warn" runId={runId} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function FindingRow({
  f,
  kind,
  runId,
}: {
  f: { label: string; summary: string; frequency: number; quote: { text: string; persona_id: string } };
  kind: "success" | "warn";
  runId: string;
}) {
  return (
    <div className="px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-[15px] font-medium text-foreground">{f.label}</h4>
        <span className="shrink-0 text-xs text-subtle tabular-nums">
          {f.frequency}×
        </span>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.summary}</p>
      <Quote text={f.quote.text} personaId={f.quote.persona_id} runId={runId} kind={kind} />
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
  kind,
}: {
  text: string;
  personaId: string;
  runId: string;
  kind?: "success" | "warn";
}) {
  const borderColor =
    kind === "success"
      ? "border-success/40"
      : kind === "warn"
        ? "border-warn/40"
        : "border-accent/40";
  return (
    <blockquote className={cn("mt-3 rounded-r border-l-2 bg-surface/30 px-3 py-2", borderColor)}>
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
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
