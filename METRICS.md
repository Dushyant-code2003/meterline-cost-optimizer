# Metrics — TokenTrim (by Meterline)

Teams audit their LLM bill a few times a year, not every morning — so **daily active users (DAU) is the wrong metric**. TokenTrim is a trust-driven lead-generation loop, so our metrics track whether visitors actually get a credible answer, save it, share it, and turn into qualified Meterline conversations.

## North Star Metric
**Qualified High-Savings Reports Shared or Saved per Week** (completed reports with **public list-price savings `> \$1,000/month`** where the user either entered their email or opened a shared `/r/[slug]` link).

*Why this metric:* Raw pageviews and DAU can be inflated by curiosity clicks from Hacker News. Counting *saved or shared* reports with **`> \$1,000/mo`** in real public savings proves both halves of the product simultaneously: engineers trusted the math enough to save/share it, *and* the workload is large enough for Meterline to profitably sell committed capacity.

## 3 Input Metrics That Drive It
1. **Report Completion Rate** (`completed deterministic reports ÷ unique visitors`, target **≥ 35%**): measures whether plain-English intake, sensible defaults, and instant math remove the token-estimation friction that normally kills calculator funnels.
2. **Email / Share Capture Rate** (`saved reports + price-drop alerts ÷ completed reports`, target **≥ 20%**): measures *trust in the output*. Users only hand over their work email *after* seeing results if the breakdown, sources, and honest `< \$50` state feel credible.
3. **Share-Loop Referral Factor** (`new calculator starts coming from /r/[slug] CTAs ÷ total saved reports`, target **≥ 0.30** in month 1, growing toward **≥ 1.0**): measures whether dynamic OG/Twitter cards turn one CFO/CTO audit into organic team and social sharing.

## What I'd Instrument First
Before adding complex dashboards, track just **5 server-side / minimal events** (no heavy third-party analytics script that hurts Lighthouse mobile score):
1. `intake_attempted` (with outcome: `ok`, `rate_limited`, `daily_cap_reached`, `schema_mismatch`, `timeout`)
2. `report_calculated` (bucketed by savings tier: `already_optimized`, `standard`, `high_savings`)
3. `lead_saved` (with `lead_type`: `save_report`, `price_drop_alert`, `meterline_call`)
4. `share_page_viewed` (referrer present vs. direct)
5. `share_cta_clicked` (`/r/[slug]` → `/`)

## What Number Would Make Me Change Direction
If after **300+ completed reports** our **Email Capture Rate on `> \$1,000/mo` reports falls below 8%** (or **call booking rate falls below 10%** of saved high-savings leads), the bottleneck isn't traffic — it's trust or timing. I would pause acquisition and investigate whether visitors doubt our quality tiers (solution: add a live side-by-side prompt spot-check) or simply want CSV import from their real OpenAI/Anthropic billing export rather than manual estimates.
