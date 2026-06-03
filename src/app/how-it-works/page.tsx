import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "How it works · Litmus",
  description: "How Litmus generates synthetic personas grounded in real Reddit and X voices.",
};

export default function HowItWorksPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
        Back
      </Link>

      <h1 className="mt-8 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        How Litmus works
      </h1>
      <p className="mt-4 text-lg text-muted">
        From your problem statement to a structured report — in plain language.
      </p>

      <div className="mt-12 flex flex-col gap-12 text-[15px] leading-relaxed text-foreground">
        <Step n="1" title="You tell us what you&rsquo;re testing">
          A problem statement, an idea (or design images), and a target audience.
          The <strong>problem statement</strong> is the highest-signal input —
          people post about problems on Reddit and X, not about solutions, so
          this is what drives our search later.
        </Step>

        <Step n="2" title="We figure out who your users are">
          A model parses your audience description into structured axes —
          geography, age range, profession, life stage. These become the
          diversity constraints for the personas we generate.
        </Step>

        <Step n="3" title="We scan Reddit and X for real voices">
          Using your problem statement, idea, and audience axes, we find ~6–12
          relevant subreddits and ~6–10 X search queries. We pull the last 30
          days of posts, drop noise (low-engagement, deleted, off-topic), and
          keep ~30–50 genuine snippets that match your problem space.
          <br />
          <br />
          <strong>This is the &ldquo;real voices&rdquo; part.</strong> Every
          quote we pull keeps its source URL so you can verify the provenance
          later.
        </Step>

        <Step n="4" title="We generate the synthetic personas">
          A model creates 10 diverse personas spanning your audience axes.
          Critically, each persona gets <strong>2–3 verbatim quotes from real
          Reddit and X posts</strong> baked in as their authentic voice
          samples. We also force a 33/33/33 split across sympathetic / neutral
          / contrarian stances so the test doesn&rsquo;t skew positive.
        </Step>

        <Step n="5" title="We interview each persona in character">
          All 10 personas run in parallel. Each is given their full profile
          (including the grounded voice samples) and the interview script. They
          answer in character — speaking with the voice of the real people
          they&rsquo;re grounded in, not generic AI-speak.
        </Step>

        <Step n="6" title="We synthesize the report">
          A model aggregates all 10 interview transcripts into a structured
          report: headline finding, executive summary, where it works, where
          it fails, themes with verbatim quotes, sentiment distribution, stance
          breakdown, and concrete next steps.
        </Step>
      </div>

      <div className="mt-16 rounded-md border border-border bg-surface px-5 py-4">
        <h2 className="font-semibold text-foreground">Two things to know</h2>
        <ul className="mt-3 space-y-2 text-sm text-muted">
          <li>
            <strong className="text-foreground">10 synthetic personas is a qualitative read, not a statistical one.</strong>{" "}
            That&rsquo;s sufficient for finding themes and surfacing concerns
            (Nielsen&rsquo;s 5-user rule × 2). It is not enough for
            &ldquo;X% would pay&rdquo; claims.
          </li>
          <li>
            <strong className="text-foreground">Quotes in the report are from the simulated interviews</strong> —
            not directly copy-pasted from Reddit or X. Each persona&rsquo;s
            <em> voice</em> was grounded in real posts, but their interview
            answers are generated in character. Click any persona in the report
            to see their original grounding source URLs.
          </li>
        </ul>
      </div>

      <div className="mt-10 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
        >
          Try a Litmus test →
        </Link>
      </div>
    </main>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface font-mono text-sm tabular-nums text-accent">
        {n}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <div className="mt-2 text-muted">{children}</div>
      </div>
    </div>
  );
}
