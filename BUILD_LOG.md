# Build Log

## Day 1 — 2026-12-22
**Hours worked:** 2.5
**Shipped today:** *(Timeline note: brief received 2026-12-21; Day 1 started 2026-12-22.)* Researched and verified live December 2026 pricing, prompt caching rates, batch discounts, and leaderboard placements across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI hosting Meta Llama). Scaffolded the Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 project, added Vitest and Zod, configured `.github/workflows/ci.yml` for lint/type-check/tests on `main`, pushed to public GitHub repo (`Dushyant-code2003/meterline-cost-optimizer`), and created `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `src/types/workload.ts`, `src/data/models.ts` (18 verified models; DeepSeek's 2-model lineup noted explicitly), and initial catalog integrity tests. Also completed the deterministic cost engine (`src/lib/schemas/workload.ts`, `src/lib/cost-engine/`), side-by-side Downgrade vs. Smart Routing comparison (`compared_not_selected`), public-savings-only `$50`/`$1,000` thresholds, volume-aware cache hit rates (95% / 80% / 50% flagged), hand-calculated caching + batch test, updated OpenAI GPT-6 background discount to verified 40% (8h window), and drafted `TESTS.md`, `ARCHITECTURE.md`, and `RETRO.md`. Finally built the Groq plain-English intake endpoint (`POST /api/intake`), strict Zod output parser (`inferredFields`), abuse guards (per-IP rate limits, 1,500-char limit, hard `$5/day` spend cap), `.env.example`, `PROMPTS.md`, and 8 new intake/security tests (22 total passing).
**Learned:** Real-world LLM pricing has sharp edge cases worth modeling honestly — DeepSeek consolidated into 2 active API models with Peak vs. Off-Peak (50% off) pricing rather than a classic 24h Batch API; Mistral's batch API doesn't guarantee stacking with prompt caching; Together AI's serverless prefix caching is best-effort without a published discount SLA; and Google Gemini 4 uses implicit caching with a 4,096-token floor. Also hit npm naming rules when scaffolding into a capitalized `Credex` folder and solved it via a lowercase temp folder move.
**Stuck on:** Resend domain/DNS verification still needs to be configured on Day 2, and the LLM API provider key for Day 3's plain-English intake needs to be chosen. **Locked in end of Day 1:** product name **TokenTrim**, database **Neon Postgres**, and early skeleton deployed live at https://meterline-cost-optimizer-phi.vercel.app.
**Tomorrow:** Design and implement the deterministic cost engine (`src/lib/cost-engine/`) with Zod workload schemas, explicit lever ordering (zero double-counting), top-3 alternatives, and 6+ Vitest unit tests covering every edge case.

## Day 2 — 2026-12-23
**Hours worked:** 0
**Shipped today:** *(No commits — update with your honest one-line reason, e.g., exams/travel/off day.)*
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

## Day 3 — 2026-12-24
**Hours worked:** 0
**Shipped today:** *(No commits — update with your honest one-line reason.)*
**Learned:** —
**Stuck on:** —
**Tomorrow:** Ship interactive UI, Neon Postgres persistence, Resend email, dynamic OG/X cards, and entrepreneurial Markdown docs.

## Day 4 — 2026-12-25
**Hours worked:** 3.5 *(adjust to your actual hours)*
**Shipped today:** Built the complete interactive UI (hero, plain-English Groq intake box, mandatory review & edit gate with amber `Inferred` badges, multi-line workload form persisted with `useSyncExternalStore` + `localStorage`, big headline results, accessible CSS lever chart, per-line one-sentence reasons, `compared_not_selected` runner-ups, top-3 model comparisons, honest `<$50` price-drop signup, and `>$1,000` Meterline call offer). Wired Neon Postgres (`db/schema.sql`, `src/lib/db/reports.ts`, PII-stripping test), Resend email delivery (`src/lib/email/resend.ts`), `POST /api/reports`, `GET /api/reports/[slug]`, public `/r/[slug]` page (Partial Prerender), and dynamic `next/og` Open Graph + Twitter/X images. Authored `GTM.md` (498w), `UNIT_ECONOMICS.md` (608w), `LANDING_COPY.md`, `METRICS.md` (406w), and updated `ARCHITECTURE.md`, `TESTS.md`, `README.md`, and `RETRO.md`.
**Learned:** Next.js 16's `cacheComponents: true` replaces `force-dynamic` with `<Suspense>` streaming boundaries, and React 19 ESLint's `set-state-in-effect` rule pushes `localStorage` persistence cleanly onto `useSyncExternalStore` (avoiding cascading renders). Also caught and fixed an atomic `resetExample()` overwrite bug and kept server guard singletons out of client bundles.
**Stuck on:** Need live env vars (`GROQ_API_KEY`, `DATABASE_URL`, `RESEND_API_KEY` + verified domain) configured on Vercel, plus raw notes from the 3 real customer conversations for `CUSTOMER_CONVERSATIONS.md`.
**Tomorrow:** Wire live Neon/Groq/Resend env vars on Vercel, test end-to-end report saving + email + OG/X card previews, add real `CUSTOMER_CONVERSATIONS.md` interviews (and apply 1 real product tweak), and polish `RETRO.md` to 150–400 words per question.
