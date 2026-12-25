# TokenTrim (by Meterline)

**TokenTrim** is a free, login-free LLM API cost optimizer built for Seed–Series A engineering leaders and founders spending real money on OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and open-weight Llama models. Describe your workload in plain English (optional AI intake via Groq) or fill in the structured form to get an instant, deterministic, non-double-counted savings breakdown — complete with a shareable public URL, dynamic Open Graph / X preview cards, and honest advice when your stack is already lean.

- **Live Deployed URL:** https://meterline-cost-optimizer-phi.vercel.app
- **Public GitHub Repo:** https://github.com/Dushyant-code2003/meterline-cost-optimizer
- **Demo Video:** *(Add Loom / YouTube link before final submission)*

## Screenshots
*(Capture 3+ live screenshots before final submission: Hero + Plain-English Intake, Review Inferred Fields, Results + Lever Chart + Shareable Report Card.)*
- `public/screenshots/01-intake.png` — *pending capture*
- `public/screenshots/02-results.png` — *pending capture*
- `public/screenshots/03-share-og.png` — *pending capture*

## Quick Start (Local Development)

```bash
git clone https://github.com/Dushyant-code2003/meterline-cost-optimizer.git
cd meterline-cost-optimizer
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Even with **no API keys configured**, the full manual calculator, `localStorage` persistence, deterministic cost engine, and results UI work immediately.

### Verification Commands (matches GitHub Actions CI)

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### Environment Variables (`.env.example`)

| Variable | Required? | Purpose |
| --- | :---: | --- |
| `GROQ_API_KEY` | Optional (for AI intake) | Server-only Groq key powering `POST /api/intake`. Manual form works without it. |
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-20b`. |
| `INTAKE_AI_ENABLED` | Optional | Set `"false"` to disable AI intake cleanly. |
| `DATABASE_URL` | Required for saving/sharing | Neon Postgres connection string (`reports` + `leads` tables auto-bootstrapped or via `db/schema.sql`). |
| `RESEND_API_KEY` | Required for email delivery | Resend API key for transactional saved-report emails. |
| `RESEND_FROM_EMAIL` | Optional | Verified sender domain (defaults to Resend sandbox for testing). |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical base URL for share links, emails, and OG metadata. |

### Deploy to Vercel
1. Import this repo in Vercel (`Next.js` auto-detected).
2. Add the environment variables above in **Project Settings → Environment Variables**.
3. Push to `main` — Vercel builds and deploys automatically while `.github/workflows/ci.yml` verifies lint, `next typegen && tsc --noEmit`, and Vitest tests.

## Decisions (5 Key Trade-offs & Why)

1. **Deterministic engine, LLM only for intake:** Using an LLM to calculate costs or pick models invites hallucinated math and breaks trust. Groq extracts structured JSON validated by Zod and reviewed by the user *before* any calculation runs; every dollar figure is pure, tested TypeScript.
2. **Side-by-side Downgrade vs. Smart Routing (never stacked):** Early drafts routed *after* downgrading, which risked double-counting model substitution and deviated from the brief. Comparing Full Downgrade and Smart Routing from the current model and surfacing the losing option as `"compared, not selected"` keeps math airtight and transparent.
3. **Public list-price thresholds strictly exclude Meterline's 20% discount:** Applying `$50` and `$1,000` rules *after* Meterline's flat 20% committed discount would make any lean `>$250/mo` stack falsely appear to "save `>$50`." Both thresholds strictly evaluate public list-price savings only; Meterline's 20% sits in its own clearly labeled line item.
4. **Volume-aware cache hit rates & conservative provider quirks:** Real prompt caches expire on 5m–30m TTLs, and providers don't behave uniformly. Low-volume workloads (`<20 req/hr`) drop from 95% to a flagged 50% hit rate; Gemini 4 enforces a 4,096-token floor; Mistral batch doesn't stack with caching; Together AI serverless caching is modeled at `$0` (no SLA); and OpenAI GPT-6 uses its verified 40% (8h) background discount.
5. **Custom CSS/SVG lever chart over heavy charting libraries:** Skipping Recharts/Chart.js saves ~150KB of client JavaScript, keeps mobile Lighthouse Performance high, makes ARIA progressbar accessibility effortless, and produces crisp screenshot-ready bars with zero hydration flicker.
