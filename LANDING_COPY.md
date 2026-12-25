# Landing Copy — TokenTrim (by Meterline)

## Hero Headline (6 words — limit: ≤ 10 words)
> **Cut your LLM bill without guessing.**

## Subheadline (18 words — limit: ≤ 25 words)
> Compare cheaper models, prompt caching, batch pricing, and smart routing across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Llama.

## Primary CTA Copy
- Header & hero action: **`Calculate savings`**
- Plain-English intake button: **`Fill form with AI`**
- Post-AI review gate button: **`Looks good — calculate savings`**
- Post-results lead capture:
  - Standard: **`Email me this report`**
  - High savings (`> $1,000/mo`): **`Save report & request call`**
  - Already optimized (`< $50/mo`): **`Alert me on price drops`**

## Social Proof Block *(MOCKED — explicitly labeled as mocked preview)*
> *Note: These three quotes are mocked placeholders for layout/copy preview and are labeled `"Mocked examples for preview"` directly in the UI.*

1. *"Moving ticket tagging off a frontier model paid for our observability stack twice over."* — Sample B2B SaaS Team *(mocked)*
2. *"The non-double-counted lever chart was the first savings estimate our CFO didn't throw back."* — Sample Seed-Stage CTO *(mocked)*
3. *"We expected a fake upsell; seeing our lean Llama setup honestly flagged as already optimal earned our trust."* — Sample DevTools Lead *(mocked)*

## FAQ (5 real questions)

1. **Is my data stored?**
   No login is required and your workload stays in your browser's `localStorage` while you explore. Data is only written to our Postgres database when you explicitly save/email a report — and your email and company name are stripped from the public share URL.

2. **How accurate is this?**
   Every token price, cache read/write rate, and batch discount traces to official provider pricing pages checked on `2026-12-22` (see `PRICING_SOURCES.md`). Real bills can still differ with reasoning-token variance, cold cache TTL misses, or long-context surcharges, which we flag honestly.

3. **Do you use an LLM to calculate costs?**
   No. The optional plain-English box uses Groq strictly to extract structured workload fields for your review. Every dollar figure, downgrade choice, routing split, caching estimate, and batch calculation is 100% deterministic TypeScript.

4. **How do you avoid double-counting savings?**
   Full Downgrade and Smart Routing compete side by side from your current model — only the single better qualifying option is selected. Caching runs on the winning model mix (never the replaced model), batch is disjoint on non-stacking providers, and Meterline's flat 20% discount is shown separately.

5. **What if I'm already using a cheap, well-optimized setup?**
   If public list-price savings are under `$50/month`, we say so honestly instead of inflating numbers with Meterline's 20% discount. You can sign up to get notified when providers cut prices for your stack.
