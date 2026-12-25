# Automated Tests

Run the full test suite locally with:

```bash
npm test
```

Run in watch mode during development:

```bash
npm run test:watch
```

## Test Inventory

### 1. `src/data/models.test.ts` (2 tests)
- **Covers all 6 required providers:** verifies OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and Together AI (Meta Llama) are present with active models.
- **Catalog integrity:** checks unique IDs, `getModelById` lookups, positive token rates, HTTPS pricing source URLs, complete task-type quality mappings, valid caching (`readPer1M < inputPer1M`), and valid batch ratios (`0 < ratio < 1`).

### 2. `src/lib/cost-engine/engine.test.ts` (12 tests)
- **Exact baseline cost:** confirms `gpt-6.3-astra` monthly input/output token math matches published prices.
- **Quality gate (`must_stay_frontier`):** verifies no downgrade or routing drops below frontier tier, while surfacing routing strictly as ineligible what-if math.
- **Non-double-counting (stacking providers):** proves `current - (downgrade + routing + caching + batch) === publicOptimized`, and confirms caching runs on the winning model rather than the replaced frontier model.
- **Non-double-counting (non-stacking providers):** verifies Mistral applies caching only to the real-time share and batch only to the uncached batchable share.
- **Routing beats full downgrade:** proves that when a workload is already on the cheapest `mid` model (`Llama 4 Maverick` for chat), full downgrade saves `$0` (`compared_not_selected`) while smart routing (35% easy requests to `Llama 3.2 3B`) is `selected` and saves real spend.
- **Meterline 20% threshold isolation (`<$50`):** proves a lean `$400/mo` setup stays in `already_optimized` (`showPriceDropSignup: true`) even though Meterline's separate 20% committed discount equals `~$80/mo`.
- **High-savings trigger (`>$1,000`):** verifies `showMeterlineCallCta: true` is driven strictly by public list-price savings.
- **Caching guardrails:** verifies Together AI serverless (`supported: false`) and short Gemini 4 prefixes (`<4,096` tokens) return `$0` caching savings instead of inventing discounts.
- **Top 3 options & reason:** confirms top-3 alternatives are sorted ascending by monthly cost and every line gets a non-empty explanation.
- **Hand-calculated caching + batch math:** verifies `claude-sonnet-5.6` (`100k req/mo`, `4k in`, `500 out`, `50% prefix`, `40% batch`) matches exact napkin math: raw `$1,300.00`, caching savings `$356.00`, batch savings `$188.80`, final `$755.20`.
- **Volume-aware cache hit rate:** verifies `>=100 req/hr` → `95%`, `20–99 req/hr` → `80%` (flagged), `<20 req/hr` → `50%` (flagged with low-volume warning).
- **Zod workload validation:** verifies valid lines pass while unknown model IDs and mismatched provider/model pairs fail cleanly.

### 3. `src/lib/intake/parser.test.ts` (5 tests)
- **Valid multi-line extraction:** accepts structured JSON lines and preserves `inferredFields` + generated line IDs.
- **Markdown fence stripping:** cleans accidental ` ```json ... ``` ` wrappers before parsing.
- **Hallucinated model rejection:** fails cleanly with `schema_mismatch` when the LLM returns a model not in `MODELS`.
- **Provider/model mismatch & out-of-range ratios:** rejects invalid pairings and ratios `> 1`.
- **Unreadable non-JSON fallback:** returns `invalid_json` with a manual-form fallback message instead of crashing.

### 4. `src/lib/security/guards.test.ts` (3 tests)
- **Per-IP sliding window rate limiter:** blocks repeated requests past quota, isolates separate IPs, returns `retryAfterSeconds`, and resets after window expiry.
- **Input length validation:** rejects blank input and descriptions `> 1,500` characters.
- **Hard daily spend cap & reconciliation:** reserves worst-case cost upfront, refunds unused delta after billing/error, blocks calls past the daily cap, and resets cleanly at `00:00 UTC`.

### 5. `src/lib/db/reports.test.ts` (1 test)
- **Public report PII stripping:** verifies `sanitizePublicReportRow` strips `email`, `company_name`, `role`, `monthly_spend_band`, and `ip_hash` while preserving public workload metrics and savings.
