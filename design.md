# Litmus AI — Design Spec

> **Tagline:** Real voices, synthetically scaled. Hear what your users would actually say.
>
> AI-driven concept and usability testing — synthetic personas grounded in real Reddit/X posts about your problem space.
>
> This file is the spec-driven-development source of truth. Update it as decisions evolve. The plan that originated this spec lives at `~/.claude/plans/so-i-wanna-create-effervescent-globe.md`.

---

## 1. Product spec

**Who it's for:** any builder — solo founders, PMs, designers, UX researchers, engineers — who needs a fast, credible read on a concept or a design before investing more time.

**What it does:** the user submits (1) what mode (concept vs usability), (2) a problem statement + idea or images, and (3) an audience description. We run N synthetic AI personas (user picks 10/30/100), each grounded in real Reddit + X posts about the problem space, through a structured interview. Output is an interactive report with verbatim quotes traceable back to source threads, plus a chat-back affordance to continue conversing with any persona.

### Competitive moats

The landscape is two camps. **AI business analyzers** ([DimeADozen](https://www.dimeadozen.ai/), [ValidatorAI](https://validatorai.com/), [IdeaProof](https://ideaproof.io/), [VenturusAI](https://venturusai.com/)) run SWOT/PESTEL/Porter's frameworks — no real personas, no user voices. **Synthetic-research tools** ([Synthetic Users](https://syntheticusers.com), [Yabble Virtual Audiences](https://www.yabble.com/virtual-audiences), [Aaru/Lumen](https://aaru.com/products#lumen), [Outset](https://outset.ai)) simulate users but with mostly opaque methodology and enterprise pricing. The "indie/solo serious builder who wants depth" middle is empty.

Our eight defensible bets:

1. **Quote provenance** — every quote in every report traces back to a clickable Reddit/X thread. Nobody else does this. Verifiable, screenshot-worthy.
2. **"You don't need another SWOT — you need to hear from your users."** — direct positioning shot at the framework camp. They give the *founder's* view of the idea. We give the *user's* view.
3. **Radical methodology transparency** — competitors are black boxes (Aaru, DimeADozen, IdeaProof, Venturus tell you almost nothing about how their AI works). We publicly describe stance distribution (33/33/33), grounding density per persona, the actual prompts (in [`workers/shared/prompts.py`](./workers/shared/prompts.py)), and the calibration disclaimer scaling with N. Make this a marketing asset, not just internal hygiene.
4. **Honest sample-size framing** — 10/30/100 with explicit qualitative-saturation-vs-quantitative-reliability calibration. Nobody else addresses statistical significance directly; Yabble defaults to N=50/question with no explanation.
5. **Both modes, same pipeline** — concept + usability under one roof for indie builders. Yabble does image concept testing only; the framework camp does no usability; Outset is real-human only.
6. **Chat-back as brand signature** — post-interview free-form persona chat that stays in character. Yabble has post-survey chat (closest analog); make ours the demo-video moment.
7. **Configurable persona count up to 100** — Yabble caps at 8; framework camp has zero. Our 100-persona deep-dive is unique at our price point.
8. **Empty-middle pricing** — $20–50/run for serious depth, or freemium gated by Google account. The indie tier ($19–99 one-shot frameworks) and the enterprise tier ($800+/mo Yabble, presumably similar Aaru/Outset) are both full; the serious-solo-builder middle has no good option.

**Problem-statement-first scraping is what unlocks moat #1.** Reddit/X posts are about *problems*, not *solutions*, so asking "what problem are you solving?" upfront produces dramatically richer grounding samples than scraping by solution keywords.

**What we won't be:** not another SWOT/market-sizing tool (commoditized — we embed a brief competitor section in the report and call it done); not real-human moderation (Outset's territory, different cost structure); not enterprise-first (Yabble's territory, five-year head start). Indie/solo serious builder is our wedge.

---

## 2. UX flows

### Routing pattern (auth-aware root)

`/` is auth-aware: **unauthenticated visitors see the marketing page; authenticated visitors see the dashboard.** Same URL, different content based on session. (Linear/Notion pattern.) After Google OAuth completes, the user lands back at `/` and sees the dashboard.

| Path | Unauth | Auth |
|------|--------|------|
| `/` | Marketing page | Dashboard |
| `/new` | Redirect to `/` (with sign-in prompt) | 3-step flow |
| `/runs/[id]` | Redirect to `/` | Live status (if running) or report (if done) |
| `/persona/[runId]/[personaId]` | Redirect to `/` | Chat-back |

### Marketing page (`/` when unauthenticated)

Deliberately minimal — Linear-clean. No sample report, no "how it works" diagram, no testimonials in v1.

- **Hero**: tagline "Real voices, synthetically scaled."
- **Subline**: "Concept and usability testing with personas grounded in real Reddit and X posts."
- **Single CTA**: "Run a Litmus test" → triggers Google OAuth.
- That's it. One scroll, one CTA, one decision.

### Dashboard (`/` when authenticated)

Single page, top-bar + main content. No sidebar in v1.

**Top bar (sticky):**
- Left: Litmus wordmark
- Right: account avatar with dropdown (Account, Sign out)
- Right (next to avatar): primary "+ New test" button — always visible

**Main area:**
- Header line: "Your tests" (or no header if empty state)
- List of run cards, sorted by recency, but **running cards pin to the top** within the same date bucket
- Click any card → `/runs/[id]`

**Run card schema (rich):**
```
┌───────────────────────────────────────────────┐
│ CONCEPT  ✓ Done                     Apr 30   │
│ AI note-taking for grad students             │
│ N=30 · 73% positive · 4 themes               │
└───────────────────────────────────────────────┘
```
Fields: mode badge (CONCEPT / USABILITY) · status (✓ Done / ⏳ Running 14/30 / ⚠ Error) · date · problem-statement title (truncated to one line) · sample size · headline metric:
- Done → `{positive_pct}% positive · {theme_count} themes`
- Running → live status text (`Generating personas… 8 of 30`)
- Error → short error reason

**Empty state (zero runs):**
- Centered: "Start your first Litmus test" headline
- One sub-line: "Test a concept or design against synthetic personas grounded in real Reddit and X posts."
- Single primary button: "+ New test" → `/new`

**Free-tier indicator:** small unobtrusive line near the avatar — `2 of 3 daily runs used` — wired to the rate limit. Click → upgrade dialog (v1.5).

### `/new` — 3-step progressive-disclosure flow

**Architecture:** single page at `/new` with sliding transitions between steps (state held in React, not URL). Browser back/forward handled by step state, not history. `[✕ Cancel]` returns to dashboard.

**Validation:** strict — `[Continue →]` is disabled until required fields are filled. Required fields: mode (step 1), problem statement and either idea-text or ≥1 image (step 2), audience description (step 3). Sample size has a default (30) so it's always valid.

**Voice input (🎤):** always visible to the right of every textarea. Click → starts recording; click again → stops + sends to `/api/transcribe`; transcript appends to the textarea contents.

1. **Mode picker** — two big tiles: "Test an idea" (concept) / "Test a design" (usability). Hover/active border shifts to sage.
2. **Problem & stimulus**:
   - Problem statement (always first) — short textarea + 🎤. *"What problem are you solving?"* This drives Reddit/X scraping queries.
   - If concept mode: idea description textarea + 🎤. Optional title.
   - If usability mode: drag-drop image upload (PNG/JPG), multi-image. Optional context note + 🎤.
3. **Audience & sample size**:
   - Audience description: textarea + 🎤. Optional structured fields (geography, age, profession, domain knowledge) under "Add details ↓".
   - Sample-size selector: three stacked rows with radio + cost/latency inline:
     - ◯ **10** — Quick scan · ~$0.10 · 30s
     - ● **30** — Standard · ~$0.30 · 90s (default)
     - ◯ **100** — Deep dive · ~$1.00 · 3min

Progress bar across top: 1 of 3, 2 of 3, 3 of 3. Submit → redirect to `/runs/[id]`.

### `/runs/[id]` — single canonical URL for status + report

While running, the page shows animated status updates: *"Parsing your audience…" → "Pulling 50 real voices from Reddit & X about [problem]…" → "Generating N personas…" → "Running interview 14 of N…" → "Synthesizing themes…"*

When the run completes, the same URL flips to render the interactive report — long scroll, sticky TOC, click-to-chat persona cards. No separate status URL.

### `/persona/[runId]/[personaId]` — chat-back

Continue conversing with a single persona who retains their grounding + interview context.

### Voice input
- Browser `MediaRecorder` → POST audio blob to `/api/transcribe` → OpenAI Whisper.
- 🎤 button only on text fields, never file uploads.

### Visual direction

Linear-clean. Dark mode only in v1 (light mode if users ask).

- Background: near-black (`#0a0a0b` ish)
- Surface: subtle border (1px, low contrast) over background — no fills, no shadows
- Type: Inter for UI; JetBrains Mono (or similar) for persona-panel + quote rendering
- Color: monochrome white-on-near-black with a **subdued sage / litmus-paper green** accent for primary actions and active states
- Wordmark: just "Litmus" (no "AI" suffix in the UI)
- Density: generous whitespace, no decorative elements, no gradients, no rounded-card-with-shadow
- Motion: minimal, only for status-update transitions and modal open/close

---

## 3. Data model (Postgres)

### NextAuth.js standard tables
- `User`, `Account`, `Session`, `VerificationToken` (managed by `@auth/pg-adapter`).

### Litmus tables
```sql
CREATE TABLE runs (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  mode            TEXT NOT NULL CHECK (mode IN ('concept', 'usability')),
  status          TEXT NOT NULL CHECK (status IN ('queued','parsing','grounding','generating','interviewing','synthesizing','done','error')),
  problem         TEXT NOT NULL,
  idea            TEXT,                       -- concept mode
  design_urls     TEXT[],                     -- usability mode (S3 / Vercel Blob URLs)
  design_context  TEXT,
  audience_raw    TEXT NOT NULL,
  audience_axes   JSONB,                      -- output of audience parser
  sample_size     INTEGER NOT NULL CHECK (sample_size IN (10, 30, 100)),
  personas        JSONB,                      -- array of persona objects
  transcripts     JSONB,                      -- array of interview transcripts
  report          JSONB,                      -- final synthesized report
  error           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_runs_user_id ON runs(user_id);
CREATE INDEX idx_runs_created_at ON runs(created_at DESC);

CREATE TABLE grounding_cache (
  id              TEXT PRIMARY KEY,
  problem_hash    TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('reddit', 'x')),
  query_key       TEXT NOT NULL,              -- subreddit name or X query
  snippets        JSONB NOT NULL,             -- array of GroundingSnippet
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL        -- 7 days from created_at
);

CREATE UNIQUE INDEX idx_grounding_cache_lookup ON grounding_cache(problem_hash, source, query_key);

CREATE TABLE persona_chats (
  id              TEXT PRIMARY KEY,
  run_id          TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  persona_id      TEXT NOT NULL,              -- e.g. "p3"
  messages        JSONB NOT NULL,             -- chat history
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_persona_chats_run_id ON persona_chats(run_id);
```

---

## 4. Pipeline architecture

A run goes through 7 steps. Each is a Python worker function with a clear input/output contract. The orchestrator (Next.js API route or Vercel cron-triggered Python function) advances the run through statuses.

| Step | Worker | Status | Model | Notes |
|------|--------|--------|-------|-------|
| A | `audience_parser.py` | `parsing` | Sonnet | Free-text audience → structured axes JSON. |
| B | `topic_extractor.py` | `parsing` | Sonnet | Problem + idea/design → subreddits, X queries. |
| C | `grounding/reddit.py` + `grounding/twitter.py` | `grounding` | Haiku (classifier) | Parallel; check cache first. |
| D | `persona_generator.py` | `generating` | Sonnet | N personas with stance distribution. |
| E | `interview_runner.py` | `interviewing` | Haiku × N parallel | Concept or usability prompt per persona. |
| F | `synthesizer.py` | `synthesizing` | Sonnet | Aggregates transcripts → report. |
| G | (frontend) | `done` | — | Persists final state, renders report. |

### Concurrency
- Step E runs N parallel calls. With Anthropic SDK we batch with `asyncio.gather`. Tier limits matter — at N=100 we may need to stagger.
- Step C runs Reddit + X in parallel; within Reddit, subreddit fetches are sequential with 0.5s delay (Arctic Shift politeness).

### Caching
- `grounding_cache` keyed by `(problem_hash, source, query_key)` with 7-day TTL. `problem_hash` is `sha256(normalize(problem_statement))`.

### Cost/latency budgets (per run)
| N | Budget cost | Budget latency (P95) |
|----|------------|----------------------|
| 10 | $0.10 | 30s |
| 30 | $0.30 | 90s |
| 100 | $1.00 | 180s |

### Quote provenance
Every quote in the final report must include the `persona_id` AND the `voice_sample_url` for the underlying grounding snippet (when applicable). Surface URLs as clickable links in the UI.

### Hallucination calibration
- Persona generation enforces stance distribution (~33% sympathetic / 33% neutral / 33% contrarian). Verify post-generation; if drift detected, regenerate.
- Synthesizer is instructed to surface contrarian voices in `where_it_fails` even if they're a minority.

---

## 5. API contracts

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/runs` | required | Kick off a new run. Body: `{ mode, problem, idea?, designUrls?, designContext?, audience, sampleSize }`. Returns `{ id }`. |
| GET | `/api/runs` | required | List user's runs (paginated). |
| GET | `/api/runs/[id]` | required (owner only) | Poll status / fetch report. |
| POST | `/api/transcribe` | required | Accept audio blob, return Whisper transcript. |
| POST | `/api/chat/[runId]/[personaId]` | required (owner only) | Continue chatting with a persona. |
| `/api/auth/[...nextauth]` | — | NextAuth.js handlers (Google). |

---

## 6. Auth model

- NextAuth.js with Google OAuth provider, Postgres session adapter (`@auth/pg-adapter`).
- `/` is auth-aware: marketing page when unauthenticated, dashboard when authenticated.
- All other routes require a session; unauthenticated visits redirect to `/`.
- Free-tier rate-limit: **3 runs per Google account per day** (subject to change).
- Run access is owner-scoped: `user_id == session.user.id`.

---

## 7. Critical files

| Path | Role |
|------|------|
| `src/app/page.tsx` | Auth-aware root: marketing page when unauthenticated, dashboard when authenticated |
| `src/app/new/page.tsx` | 3-step flow (auth-gated) |
| `src/app/runs/[id]/page.tsx` | Single canonical URL: live status while running, interactive report when done |
| `src/app/persona/[runId]/[personaId]/page.tsx` | Chat-back |
| `src/app/api/runs/route.ts` | POST: kick off; GET: list |
| `src/app/api/runs/[id]/route.ts` | GET: status / report |
| `src/app/api/transcribe/route.ts` | POST: Whisper |
| `src/app/api/chat/[runId]/[personaId]/route.ts` | POST: chat-back |
| `src/app/api/auth/[...nextauth]/route.ts` | NextAuth handlers |
| `src/lib/auth.ts` | NextAuth config |
| `src/lib/db.ts` | Postgres client |
| `workers/audience_parser.py` | Step A |
| `workers/topic_extractor.py` | Step B |
| `workers/grounding/reddit.py` | Step C (Reddit) |
| `workers/grounding/twitter.py` | Step C (X) |
| `workers/persona_generator.py` | Step D |
| `workers/interview_runner.py` | Step E |
| `workers/synthesizer.py` | Step F |
| `workers/shared/claude.py` | Anthropic client + model constants |
| `workers/shared/prompts.py` | All system prompts |

---

## 8. Open questions to revisit

1. **Pricing** — free for v1 (rate-limited per Google account), or gated from day one?
2. **Free-tier rate limit** — confirmed 3 runs/day, or different?
3. **Domain** — register before kickoff so OAuth callback URL is fixed (`litmusai.com`, `getlitmus.ai`, `trylitmus.com`).
4. **Whisper provider** — OpenAI or self-hosted via Replicate?
5. **Worker hosting** — Vercel serverless, AWS Lambda, or run in-process via Next.js API route Python interop? (See architecture trade-off below.)
6. **At N=100, do we stream synthesis to keep the UI lively?**

### Worker hosting trade-off
Vercel serverless has a 5-min execution limit on Pro and 10s/15s on Hobby — N=100 runs may exceed that. Three options:
- **Vercel Functions (Pro)** — simplest, fits within 5 min for N≤30 reliably. May time out at N=100.
- **AWS Lambda** — same pattern as `~/Claude Code/financial-pain-dashboard/aws-lambda/`; up to 15 min.
- **Background queue (Inngest, Trigger.dev, or simple Postgres-polled worker)** — cleanest at scale.

Default v1 plan: Vercel functions for N≤30; defer N=100 to v1.5 with Lambda or queue.
