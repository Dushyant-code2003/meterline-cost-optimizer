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

## Data Flow (current status: Day 2)
1. **Model Catalog (`src/data/models.ts`):** Typed single source of truth synced 1:1 with `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
2. **Workload Schema (`src/lib/schemas/workload.ts`):** Zod v4 validates bounds, finite numbers, valid model IDs, and provider↔model consistency.
3. **Deterministic Cost Engine (`src/lib/cost-engine/`):** Pure functions with zero network or LLM calls:
   - Compares **Full Downgrade** vs. **Smart Routing (from current model)** and picks the single better eligible option (loser shown as `compared_not_selected`).
   - Applies **Prompt Caching** (95% hit / 5% TTL write, minimum token floors, explicit storage fees) and **Batch Pricing** (disjoint on non-stacking providers like Mistral/Together).
   - Computes **Meterline Committed Capacity (flat 20% off)** as a separate line item **excluded** from the `$50` and `$1,000` thresholds.
4. *(Days 3–5 to add)* Plain-English intake API, abuse guards, Neon Postgres persistence, Resend transactional email, public share route, and dynamic OG/X images.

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
*(To be completed Day 5 once DB schema and caching layers are wired.)*
