# Architecture — TokenTrim (by Meterline)

*(Living draft — updated daily as modules ship.)*

## System Diagram

```mermaid
flowchart LR
    U[Visitor] --> UI[Next.js 16 App Router UI]
    UI -->|localStorage| LS[(Browser State)]
    UI -->|Plain-English text| Intake[POST /api/intake]
    Intake --> Guard{IP Rate Limit + Max Length + Daily $ Cap}
    Guard -->|Blocked / Cap Hit| Fallback[Clear Message -> Manual Form]
    Guard -->|Allowed| LLM[LLM API - Structured JSON]
    LLM --> Zod{Zod Schema Validator}
    Zod -->|Invalid / Timeout| Fallback
    Zod -->|Valid + inferred flags| Review[Review & Edit Form]
    Review --> Engine[Pure TS Cost Engine]
    Engine --> Results[Results + Lever Chart + Top 3]
    Results -->|Save / Price Alert / Call CTA| Save[POST /api/reports]
    Save --> DB[(Neon Postgres: reports + leads)]
    Save --> Email[Resend Verified Domain]
    DB --> Share["/r/[slug] (PII stripped)"]
    DB --> OG["/r/[slug]/opengraph-image + X Card"]
```

## Data Flow (Plain-English Intake → Final Report → Share Loop)
1. **Model Catalog (`src/data/models.ts`):** Typed single source of truth synced 1:1 with `PRICING_SOURCES.md` and `MODEL_TIERS.md` (18 active models across 6 providers).
2. **Optional Plain-English Intake (`POST /api/intake`):** Visitor enters natural language (≤ 1,500 chars) → rate-limit + `$5/day` budget reservation → Groq (`openai/gpt-oss-20b`, JSON mode, 10s timeout) → strict Zod v4 parser (`src/lib/intake/parser.ts`) → returns structured lines with `inferredFields`.
3. **Mandatory Review Gate (`src/components/WorkloadCalculator.tsx`):** AI-extracted fields appear with amber **`Inferred`** badges; cost calculation is blocked until the user reviews/edits and clicks *"Looks good — calculate savings"*. Form state persists in `localStorage`.
4. **Deterministic Cost Engine (`src/lib/cost-engine/`):** Pure TypeScript functions with zero network or LLM calls:
   - Compares **Full Downgrade** vs. **Smart Routing (from current model)** and picks the single better eligible option (runner-up shown as `compared_not_selected`).
   - Applies **Prompt Caching** (volume-aware hit rate: 95% / 80% / 50%, TTL writes, prefix floors, explicit storage fees) and **Batch Pricing** (disjoint on non-stacking providers like Mistral/Together).
   - Computes **Meterline Committed Capacity (flat 20% off)** as a separate line item **excluded** from the `$50` and `$1,000` thresholds.
5. **Lead Capture & Storage (`POST /api/reports`):** Rate-limited (5 req / 10 min per IP), recalculates deterministically on the **server** (never trusts client math), writes public snapshot to Neon `reports` table and private PII to `leads` table (`db/schema.sql`), then emails the link via Resend.
6. **Share Loop (`/r/[slug]` + dynamic OG/X cards):** Public route selects *only* non-PII columns from `reports` (never joins `leads`), renders `<ResultsView isPublicShare />`, and serves dynamic `1200×630` PNG previews via `next/og` (`opengraph-image.tsx` + `twitter-image.tsx`).

## Why This Stack
- **Next.js 16 (App Router) + TypeScript:** Keeps LLM keys and DB credentials strictly server-side via route handlers, enables Server Components for fast mobile Lighthouse scores, and ships native `next/og` image generation for shareable savings cards.
- **Neon Postgres:** Serverless Postgres with clean branching and generous free tier; naturally separates public `reports` from private `leads` tables.
- **Zod + Vitest:** Single validation contract shared between forms, LLM output parsing, and API routes; fast unit tests in CI.

## Keeping LLM Cost & Latency Bounded
- **Server-only API key:** `GROQ_API_KEY` lives strictly in environment variables and is read only inside `POST /api/intake` via `src/lib/intake/groq.ts` (never imported into client components).
- **Hard input cap:** Descriptions longer than **1,500 characters** are rejected (`400`) before touching Groq.
- **Per-IP sliding-window rate limits:**
  - `POST /api/intake`: **10 requests / 10 minutes per IP**
  - `POST /api/reports` *(Day 5)*: **5 requests / 10 minutes per IP**
- **Hard $5/day global spend cap (`DailySpendBudgetGuard`):** Reserves a conservative **$0.005** per call *before* invoking Groq so concurrent traffic cannot burst past `$5.00/day`. After completion, actual spend is reconciled using conservative `$0.59 / $0.79` per-1M rates (or released on upstream error/timeout). When hit, `/api/intake` returns HTTP `429` (`daily_cap_reached`), skips the LLM call completely, shows the `00:00 UTC` reset time, and falls back to the manual form.
- **Bounded latency & output:** `AbortSignal.timeout(10_000)` (10s cap), `temperature: 0`, `max_tokens: 1200`, `response_format: { type: "json_object" }`.
- **Kill switch:** Setting `INTAKE_AI_ENABLED=false` turns off all LLM calls while leaving the full calculator functional.
- **Serverless scaling caveat:** In-memory rate limits and budget counters work cleanly per instance today; Day 5 / production notes explain upgrading to atomic **Neon Postgres** or **Upstash Redis** counters across horizontal serverless instances.

## What Would Change at 10,000 Reports / Day
1. **Distributed rate limits & spend cap:** Replace in-memory `SlidingWindowRateLimiter` and `DailySpendBudgetGuard` with atomic **Upstash Redis** (`INCRBYFLOAT` + TTL) or **Neon Postgres** counters so limits hold strictly across all serverless regions/instances.
2. **Async email & CRM queue:** Move Resend delivery and Slack/HubSpot high-savings alerts off the synchronous `POST /api/reports` request path onto a durable queue (e.g., QStash / Inngest / SQS) with retries and dead-letter handling.
3. **OG image caching & edge CDN:** Cache generated `/r/[slug]/opengraph-image` PNGs aggressively (`Cache-Control: public, max-age=86400, immutable` keyed by slug + pricing version) so social crawlers never hammer Postgres or recompute `ImageResponse`.
4. **DB schema & indexing:** Stop lazy `CREATE TABLE IF NOT EXISTS` in request handlers and move to versioned SQL migrations (`db/schema.sql`), add Neon connection pooling (`PgBouncer`), and store a `pricing_snapshot_version` column on `reports` so historical share links remain reproducible even after providers change prices.
5. **Intake caching & abuse shielding:** Hash normalized plain-English descriptions in Redis (TTL 24h) to skip redundant Groq calls for repeated example prompts, and add invisible Turnstile/bot protection only if abuse exceeds IP-limit thresholds.
6. **Observability & price-change alerts:** Emit structured JSON logs for intake failure rates, add a nightly cron job comparing live pricing tables to `models.ts`, and trigger automated re-evaluation emails for stored `price_drop_alert` leads.
