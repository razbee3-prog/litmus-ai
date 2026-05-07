import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { DashboardHeader } from "@/components/DashboardHeader";
import { PersonaChat } from "@/components/PersonaChat";
import { getDailyRateLimit } from "@/lib/runs";
import { loadChatContext, loadChatMessages } from "@/lib/personaChat";
import { cn } from "@/lib/cn";

interface PageProps {
  params: Promise<{ runId: string; personaId: string }>;
}

function getInitials(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export const dynamic = "force-dynamic";

export default async function PersonaChatPage({ params }: PageProps) {
  const { runId, personaId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);

  const [context, messages, rateLimit] = await Promise.all([
    loadChatContext(runId, personaId, userId),
    loadChatMessages(runId, personaId, userId),
    getDailyRateLimit(userId),
  ]);
  if (!context) notFound();

  const { persona, transcript } = context;
  const displayName = session.user.name ?? session.user.email ?? "You";

  const stanceColor =
    persona.stance === "sympathetic"
      ? "border-success/40 text-success"
      : persona.stance === "contrarian"
        ? "border-warn/40 text-warn"
        : "border-border-strong text-muted";

  return (
    <>
      <DashboardHeader
        rateLimit={rateLimit}
        user={{ name: displayName, initials: getInitials(displayName) }}
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <Link
          href={`/runs/${runId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
          Back to report
        </Link>

        {/* Persona profile card */}
        <section className="mt-6 rounded-md border border-border bg-surface p-5">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border text-sm font-medium tabular-nums",
                stanceColor
              )}
            >
              {persona.id.replace("p", "")}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <h1 className="text-lg font-medium text-foreground">
                  {persona.name}
                </h1>
                <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                  {persona.stance}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {persona.age} · {persona.location} · {persona.occupation}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-foreground">
                {persona.background}
              </p>
            </div>
          </div>

          {persona.voice_samples?.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                Voice grounding
              </div>
              <div className="mt-2 flex flex-col gap-2">
                {persona.voice_samples.slice(0, 3).map((sample, i) => (
                  <blockquote
                    key={i}
                    className="rounded-r border-l-2 border-accent/30 bg-accent/[0.03] px-3 py-1.5 font-mono text-[12px] italic leading-relaxed text-muted"
                  >
                    &ldquo;{sample}&rdquo;
                    {persona.voice_sample_urls?.[i] && (
                      <a
                        href={persona.voice_sample_urls[i]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 not-italic text-[10px] text-subtle transition-colors hover:text-accent"
                      >
                        ↗ source
                      </a>
                    )}
                  </blockquote>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Original interview takeaway, if any */}
        {transcript?.memorable_quote && (
          <section className="mt-4 rounded-md border border-border bg-surface px-5 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-subtle">
              From the interview
            </div>
            <p className="mt-1.5 text-[14px] italic leading-relaxed text-foreground">
              &ldquo;{transcript.memorable_quote}&rdquo;
            </p>
          </section>
        )}

        {/* Chat-back */}
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-medium text-muted">
            Continue the conversation
          </h2>
          <PersonaChat
            runId={runId}
            personaId={personaId}
            personaName={persona.name}
            initialMessages={messages}
          />
        </section>
      </main>
    </>
  );
}
