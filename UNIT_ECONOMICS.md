# Unit Economics — TokenTrim (by Meterline)

All figures below are directional first-principles assumptions intended to test whether a free lead-generation calculator can profitably acquire committed-capacity customers for Meterline.

## What a Converted Customer Is Worth (LTV)
- **Target customer LLM spend:** **\$10,000/month** post-optimization (mid-range Seed/Series A team spending \$15k–\$20k pre-optimization).
- **Meterline pricing model:** Resells committed-use capacity at a **20% discount off list price** while purchasing upstream wholesale/committed blocks at an assumed **35% discount off list price**.
- **Gross margin spread:** `35% - 20% = 15%` of list-equivalent spend — or **`\$1,500/month` gross profit** per customer (**\$18,000 annual gross profit**). *(Even conservatively at 10% net margin after gateway compute/infra, gross profit is `\$1,000/month` or `\$12,000/yr`.)*
- **Retention & lifetime:** Assume **24-month average tenure** (annual committed contract, 60% Year-2+ renewal → conservative blended lifetime ~18 months).
- **Customer LTV (gross margin basis):** `\$1,500/mo × 18 months = \$27,000` (using the conservative 10% net margin case: **`\$18,000` LTV**).
- **Contract size (ARR / revenue):** `\$10,000/mo × 0.80 × 12 = \$96,000/yr` gross billing (`\$18,000/yr` gross margin revenue). For simplicity below, **$1M ARR** is defined on **gross annual contract value (ACV) of ~\$96k/customer** (and we also show the stricter net-margin equivalent).

## Customer Acquisition Cost (CAC) by GTM Channel
Assume a founder/intern opportunity cost of **\$40/hr** plus **\$15/mo** baseline infra (Neon + Vercel + Resend + Groq cap).

| Channel | Effort / Direct Spend | Customers Acquired (est.) | Blended CAC |
| --- | --- | :---: | :---: |
| Build-in-public posts (X / LinkedIn) | 8 hrs (\$320) | 1 | \$320 |
| Show HN + `r/LLMDevs` launch | 12 hrs (\$480) + \$15 infra | 2 | \$248 |
| Direct outbound w/ pre-filled report | 15 hrs (\$600) | 1 | \$600 |
| Newsletter / Discord organic tips | 4 hrs (\$160) | 0.5 | \$320 |
| Meterline gateway waitlist / trials | 2 hrs (\$80) | 1 | \$80 |
| **Blended TokenTrim CAC** | **~\$1,655 / 30 days (incl. sales call time add ~\$300/deal)** | **~5.5** *(if 1–2 convert initially, ~\$1,000–\$1,800/deal)* | **~\$1,200 – \$2,500** |

At `\$18,000–\$27,000` LTV vs. `\$2,500` fully loaded CAC (including sales engineering calls), **LTV : CAC ≈ 7× to 10×**, paying back CAC in **under 2.5 months** of gross profit.

## Required Conversion Funnel (Profitability Floor)
Using the `$18,000` conservative LTV and targeting a healthy **3:1 LTV:CAC** (max allowable CAC = `\$6,000`):
- Out of **1,000 visitors** → **400 completed reports** (40%) → **80 emails captured** (20%) → **16 high-savings (`>\$1k/mo`) qualified reports** (20% of emails) → **4 calls booked** (25% of qualified) → **1 paying customer** (25% close rate).
- That's **0.25% report → customer** (or **1.25% email → customer**, **6.25% qualified report → customer**). Even at half that rate (1 customer per 2,000 visitors), low organic acquisition cost keeps payback well under 6 months.

## What Must Be True to Drive \$1M ARR in 18 Months
- **ACV basis (\$96k gross billings/customer):** Requires **~11 paying customers** in 18 months (~0.6 customers/month). At `0.25%` report → customer, TokenTrim needs **~4,400 completed reports** (~245/month, **8/day**) — completely achievable with one strong launch plus steady SEO + share-link loops.
- **Stricter net-margin ARR basis (\$18k net margin/customer):** Requires **~56 paying customers** in 18 months (~3.1/month) → **~22,400 completed reports** (~1,245/month, **42/day**).
- **Three assumptions that must hold:** (1) Meterline secures **≥ 30–35% upstream committed discounts** so the 20% customer discount stays profitable; (2) **≥ 20%** of completed reports belong to teams actually spending `>\$5k/mo`; and (3) shareable `/r/[slug]` cards drive a **≥ 1.2× viral referral factor** so acquisition doesn't rely solely on one-time launch spikes.
