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

### 2. `src/lib/cost-engine/engine.test.ts` (10 tests)
- **Exact baseline cost:** confirms `gpt-6.3-astra` monthly input/output token math matches published prices.
- **Quality gate (`must_stay_frontier`):** verifies no downgrade or routing drops below frontier tier, while surfacing routing strictly as ineligible what-if math.
- **Non-double-counting (stacking providers):** proves `current - (downgrade + routing + caching + batch) === publicOptimized`, and confirms caching runs on the winning model rather than the replaced frontier model.
- **Non-double-counting (non-stacking providers):** verifies Mistral applies caching only to the real-time share and batch only to the uncached batchable share.
- **Routing beats full downgrade:** proves that when a workload is already on the cheapest `mid` model (`Llama 4 Maverick` for chat), full downgrade saves `$0` (`compared_not_selected`) while smart routing (35% easy requests to `Llama 3.2 3B`) is `selected` and saves real spend.
- **Meterline 20% threshold isolation (`<$50`):** proves a lean `$400/mo` setup stays in `already_optimized` (`showPriceDropSignup: true`) even though Meterline's separate 20% committed discount equals `~$80/mo`.
- **High-savings trigger (`>$1,000`):** verifies `showMeterlineCallCta: true` is driven strictly by public list-price savings.
- **Caching guardrails:** verifies Together AI serverless (`supported: false`) and short Gemini 4 prefixes (`<4,096` tokens) return `$0` caching savings instead of inventing discounts.
- **Top 3 options & reason:** confirms top-3 alternatives are sorted ascending by monthly cost and every line gets a non-empty explanation.
- **Zod workload validation:** verifies valid lines pass while unknown model IDs and mismatched provider/model pairs fail cleanly.

### 3. `src/lib/intake/parser.test.ts` *(planned Day 3)*
- Will add 3+ tests for LLM structured-output validation (valid extraction, hallucinated model fallback, timeout/invalid JSON fallback).
