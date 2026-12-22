# Pricing Sources

Every token price, prompt-caching rate, and batch-pricing multiplier used by the cost engine traces to an official provider pricing page verified on **2026-12-22**. All prices are USD per 1 million tokens (1M tokens). Short-context standard global endpoint rates are used unless noted otherwise.

## OpenAI
- `gpt-6.3-astra`: input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- Prompt caching (`gpt-6.3-astra`): write $10.00 (30m TTL, 1.25x input) / read $0.40 (0.05x input) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- `gpt-6.2-sol`: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- Prompt caching (`gpt-6.2-sol`): write $2.50 (30m TTL, 1.25x input) / read $0.10 (0.05x input) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- `gpt-6-luna`: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- Prompt caching (`gpt-6-luna`): write $0.125 (30m TTL, 1.25x input) / read $0.01 (0.10x input) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-22
- Batch / Background pricing (GPT-6): 40% off Standard for 8h background completion window (30% off for 2h window); modeled conservatively at **40% off** rather than legacy 50% Batch — https://openai.com/api/pricing/ — checked 2026-12-22
- Long-context note: requests >272K input tokens double input/cache rates and scale output 1.5x–2x.

## Anthropic
- `claude-fable-5.2`: input $8.00 / output $40.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- Prompt caching (`claude-fable-5.2`): write $10.00 (5m TTL, 1.25x input) / read $0.20 (0.025x input) per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- `claude-opus-5.6`: input $4.00 / output $20.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- Prompt caching (`claude-opus-5.6`): write $5.00 (5m TTL, 1.25x input) / read $0.20 (0.05x input) per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- `claude-sonnet-5.6`: input $2.00 / output $10.00 per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- Prompt caching (`claude-sonnet-5.6`): write $2.50 (5m TTL, 1.25x input) / read $0.10 (0.05x input) per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- `claude-haiku-5.5`: input $0.10 / output $0.50 per 1M tokens (prompts <= 100K tokens) — https://claude.com/pricing — checked 2026-12-22
- Prompt caching (`claude-haiku-5.5`): write $0.125 (5m TTL, 1.25x input) / read $0.01 (0.10x input) per 1M tokens — https://claude.com/pricing — checked 2026-12-22
- Batch API: 50% off standard input, output, cache write, and cache read (24h window); stacks with prompt caching (best-effort) — https://docs.claude.com — checked 2026-12-22
- Long-context note: `claude-haiku-5.5` switches to $0.50 input / $2.50 output above 100K input tokens.

## Google (Gemini)
- `gemini-4-carbon`: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- Prompt caching (`gemini-4-carbon`): write $4.00 (implicit caching, 4,096-token floor; 1.25x write pricing announced starting 2027-01-12) / read $0.20 (95% discount) per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- `gemini-4-hydrogen`: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- Prompt caching (`gemini-4-hydrogen`): write $1.50 (implicit caching, 4,096-token floor) / read $0.075 (95% discount) per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- `gemini-3.5-flash-lite`: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- Prompt caching (`gemini-3.5-flash-lite`): write $0.30 / read $0.03 (90% discount; plus $1.00 / 1M tokens / hour explicit storage) per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22
- Batch API: 50% off standard input/output (24h window) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-22

## Mistral
- `mistral-large-4`: input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-22
- Prompt caching (`mistral-large-4`): write $0.70 / read $0.07 (0.10x input, 64-token block minimum) per 1M tokens — https://docs.mistral.ai — checked 2026-12-22
- `mistral-small-4`: input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-22
- Prompt caching (`mistral-small-4`): write $0.15 / read $0.015 (0.10x input) per 1M tokens — https://docs.mistral.ai — checked 2026-12-22
- `ministral-3-3b`: input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-22
- Prompt caching (`ministral-3-3b`): write $0.10 / read $0.01 (modeled conservatively as standard input if uncached; docs apply 0.10x on supported endpoints) — https://docs.mistral.ai — checked 2026-12-22
- Batch API: 50% off standard input/output (24h window); modeled **non-stacking** with prompt caching because Mistral's batch pipeline does not guarantee shared prefix cache hits — https://mistral.ai/pricing — checked 2026-12-22

## DeepSeek
- `deepseek-v4-pro` (Peak): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Prompt caching (`deepseek-v4-pro`, Peak): write $1.32 / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- `deepseek-flash` (DeepSeek-V4.1-Flash, Peak): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Prompt caching (`deepseek-flash`, Peak): write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-22
- Off-peak pricing note: DeepSeek offers **50% off** outside peak hours (peak = 01:00–04:00 & 06:00–10:00 UTC Mon–Fri, excluding Chinese public holidays). We use **Peak** rates as the conservative baseline and treat 24h-deferrable workloads (`batchShare`) as eligible for the 50% off-peak window.
- Lineup note: As of December 2026, DeepSeek consolidated its API into **2 active models** (`deepseek-v4-pro` and `deepseek-flash`), retiring legacy `deepseek-chat` and `deepseek-reasoner` aliases. Rather than inventing a third model, we list both active models accurately.

## Together AI (Open-Weight Hosted Meta Llama)
- `meta-llama/Llama-3.1-405B-Instruct-Turbo`: input $3.50 / output $3.50 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-22
- `meta-llama/Llama-4-Maverick`: input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-22
- `meta-llama/Llama-3.2-3B-Instruct-Turbo`: input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-22
- Prompt caching: Together AI offers automatic **best-effort** serverless prefix caching without a guaranteed published cache-read discount SLA for multi-tenant endpoints, so the cost engine models caching savings conservatively as **$0 (unsupported guarantee)** on Together serverless — https://docs.together.ai — checked 2026-12-22
- Batch API: up to 50% off on selected serverless models (24h window); modeled conservatively as supported where applicable and flagged as model-dependent in recommendations — https://docs.together.ai — checked 2026-12-22

## Meterline Committed Capacity (Fictional Assumption)
- Flat **20% discount** off post-optimization list price (as specified in the assignment brief). Always surfaced separately from public list-price savings.
