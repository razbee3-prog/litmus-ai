<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# Litmus AI — project notes

**One-line:** Real voices, synthetically scaled. Hear what your users would actually say. AI-driven concept and usability testing with synthetic personas grounded in real Reddit/X posts about the user's problem space.

**Spec is in [design.md](./design.md)** — read it before adding features or rewriting flows.

**Stack:**
- Next.js 16 (App Router) + React 19 + Tailwind 4 + Radix UI + Lucide
- NextAuth.js with Google OAuth + Postgres adapter
- Python workers in `workers/` for the LLM pipeline (classifier → grounding → personas → interviews → synthesis)
- Anthropic SDK (Haiku for classifier+interviews, Sonnet for synthesis)
- Reddit via Arctic Shift (no API key); X via official v2 API

**Key invariants:**
- The **problem statement** is the highest-signal input — it drives Reddit/X grounding queries. Don't let it become an afterthought in the UI.
- **Sample size is user-configurable** (10 / 30 / 100). Every cost/latency reference in code or copy must scale with N — don't hardcode 30.
- **Quote provenance** — every quote in the report must trace back to a source URL. Never strip URLs from grounding snippets.
- **Stance distribution** — persona generation enforces ~33% sympathetic / 33% neutral / 33% contrarian. Don't relax this without an explicit reason (it's our anti-LLM-agreeableness lever).
- **Auth gate** — the marketing page (`/`) and sample report are public; everything else (`/new`, `/runs`, `/runs/[id]`) requires Google sign-in.

**Reusable scrapers:** `workers/grounding/reddit.py` and `workers/grounding/twitter.py` were ported from `~/Claude Code/financial-pain-dashboard/worker/` and refactored into pure functions (no DB writes).
