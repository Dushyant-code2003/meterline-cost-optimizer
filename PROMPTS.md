# Prompts & Output Schema

TokenTrim uses an LLM **in exactly one place**: converting a visitor's plain-English workload description into structured workload lines via `POST /api/intake` (powered by **Groq**, server-side only). Every cost calculation, downgrade choice, routing split, caching estimate, and recommendation is **100% deterministic TypeScript** (`src/lib/cost-engine/`).

## Runtime Configuration
- **Provider:** Groq Chat Completions API (`https://api.groq.com/openai/v1/chat/completions`)
- **Default Model:** `openai/gpt-oss-20b` (overridable via `GROQ_MODEL`)
- **Mode:** `response_format: { type: "json_object" }`, `temperature: 0`, `max_tokens: 1200`
- **Hard Timeout:** `10,000 ms` (`AbortSignal.timeout(10_000)`)
- **Kill Switch:** `INTAKE_AI_ENABLED=false` disables the LLM cleanly; the manual form continues to work end-to-end.

## System Prompt (Verbatim — synced with `src/lib/intake/prompt.ts`)

```text
You convert a plain-English description of a team's LLM API workload into structured JSON lines for a cost calculator.

Return ONLY a valid JSON object matching this exact shape (no markdown, no explanation outside JSON):
{
  "lines": [
    {
      "label": "Short descriptive name (e.g. Support chat bot)",
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "together",
      "modelId": "<exact id from the catalog below>",
      "requestsPerMonth": <positive integer>,
      "avgInputTokens": <positive integer>,
      "avgOutputTokens": <non-negative integer>,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multistep",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": <number between 0 and 1>,
      "batchableShare": <number between 0 and 1>,
      "inferredFields": ["<field names you estimated rather than read verbatim>"]
    }
  ],
  "notes": "One short sentence noting any key assumptions you made."
}

Valid catalog models (use ONLY these exact provider + modelId pairs):
<dynamically injected verbatim from src/data/models.ts — all 18 models>

Mapping & inference rules:
1. Map vague model mentions to the closest current model in the catalog:
   - "GPT-4", "GPT-4o", "GPT-4-class", "flagship OpenAI" -> provider "openai", modelId "gpt-6.3-astra"
   - "GPT-4 mini", "cheap OpenAI" -> provider "openai", modelId "gpt-6-luna"
   - "Claude", "Opus", "flagship Claude" -> provider "anthropic", modelId "claude-opus-5.6"
   - "Sonnet" -> provider "anthropic", modelId "claude-sonnet-5.6"
   - "Haiku" -> provider "anthropic", modelId "claude-haiku-5.5"
   - "Gemini Pro", "Gemini" -> provider "google", modelId "gemini-4-carbon"
   - "Gemini Flash" -> provider "google", modelId "gemini-4-hydrogen"
   - "Mistral Large" -> provider "mistral", modelId "mistral-large-4"
   - "DeepSeek" -> provider "deepseek", modelId "deepseek-v4-pro"
   - "Llama", "open-weight" -> provider "together", modelId "meta-llama/Llama-4-Maverick"
   If no model is mentioned at all, default to "openai" / "gpt-6.3-astra" and include "provider" and "modelId" in inferredFields.
2. Token defaults when missing (ALWAYS add those field names to inferredFields):
   - Support chat / RAG: avgInputTokens 1500, avgOutputTokens 400
   - Ticket tagging / classification / extraction: avgInputTokens 500, avgOutputTokens 80
   - Summarisation: avgInputTokens 2500, avgOutputTokens 350
   - Code generation: avgInputTokens 2000, avgOutputTokens 600
   - Agentic / multi-step: avgInputTokens 4000, avgOutputTokens 800
3. Caching & batch heuristics (mark in inferredFields unless explicitly stated):
   - "long system prompt", "shared context", "same instructions" -> repeatedPrefixShare 0.5 to 0.7
   - "nightly", "offline", "background", "batch", "async", "can wait" -> batchableShare 0.9 to 1.0
   - Real-time chat/support -> batchableShare 0.0
4. Quality requirement defaults (mark in inferredFields unless stated):
   - Classification / tagging / extraction -> "cheapest_that_works"
   - Chat / summarisation / RAG -> "good_enough"
   - Code generation / agentic / "must be best" -> "must_stay_frontier"
5. NEVER calculate costs, prices, or savings. Output structured workload lines only.
6. Support multiple lines (e.g., a chat bot AND a nightly tagging job = 2 items in "lines"). Max 10 lines.
```

## User Prompt Template

```text
Extract the structured workload lines from this description:

"""
<user text, trimmed, <= 1,500 chars>
"""
```

## Output Validation Schema (`src/lib/intake/parser.ts` — Zod v4)
- Strips accidental ` ```json ` markdown fences before calling `JSON.parse`.
- Rejects any `modelId` not present in `MODEL_BY_ID`.
- Rejects any mismatched `provider` ↔ `modelId` pair.
- Bounds: `lines` length `1..10`, `requestsPerMonth` integer `1..500_000_000`, `avgInputTokens` integer `1..1_000_000`, `avgOutputTokens` integer `0..500_000`, `repeatedPrefixShare` and `batchableShare` finite `0..1`.
- Filters `inferredFields` strictly to the 9 known field keys so the review UI never renders unexpected badges.

## Why I Wrote It This Way
1. **Dynamic model catalog injection:** Building the model menu straight from `src/data/models.ts` eliminates drift whenever pricing or models change.
2. **Explicit colloquial mapping table:** Real visitors write `"GPT-4-class"` or `"Claude"` instead of exact Dec 2026 IDs; mapping those explicitly inside the prompt prevents hallucinated legacy IDs.
3. **Explicit `inferredFields` contract:** Trust comes from transparency — users immediately see which numbers were estimated before any cost math runs.
4. **Hard ban on LLM math:** Rule #5 explicitly forbids price/savings calculations in the LLM response, and the Zod schema drops anything outside the structured workload shape.
5. **Conservative cost accounting:** Even when `GROQ_MODEL` defaults to cheap `openai/gpt-oss-20b`, our budget guard tracks conservative `$0.59 / $0.79` per 1M rates and reserves `$0.005` upfront per call before firing the request.

## What I Tried That Didn't Work (and How I Fixed It)
- **Early draft without a model mapping table:** Given *"We run a support bot on GPT-4-class models, about 40k chats a month"*, an early draft prompt returned `"modelId": "gpt-4"` or `"gpt-4o"`, which failed our Dec 2026 catalog validation. Adding the explicit colloquial-to-catalog mapping rules fixed the failure cleanly while keeping strict Zod rejection as the safety net.
- **Assuming `llama-3.3-70b-versatile` is always self-serve:** Checking Groq's current production catalog showed some accounts gate `llama-3.3-70b-versatile` behind enterprise access. Defaulting to `openai/gpt-oss-20b` (with `GROQ_MODEL` configurable via env var) avoided hardcoding a potentially inaccessible model ID.
- **Trusting raw `response_format: json_object` without fence stripping or Zod:** Even in JSON mode, models occasionally wrap output in backticks or return out-of-range ratios (`1.5` instead of `0.15`). Keeping `stripCodeFences` + strict Zod validation + clear manual-form fallback handles both cleanly.

## What Happens When Limits or the $5/day Spend Cap Are Hit
| Condition | HTTP Status | `errorCode` | Behavior |
| --- | :---: | --- | --- |
| `INTAKE_AI_ENABLED=false` | `503` | `ai_disabled` | Never calls Groq; shows clear message + manual form. |
| Missing/empty/over-1,500-char text | `400` | `invalid_input` | Rejected before rate-limiting/LLM; shows character limit message. |
| IP exceeds 10 req / 10 min | `429` | `rate_limited` | Returns `Retry-After` header; directs user to manual form. |
| Daily global spend reaches **$5.00 UTC** | `429` | `daily_cap_reached` | **Hard stop before calling Groq.** Displays exact reset time (`00:00 UTC`) and directs user to the full manual form. |
| Missing `GROQ_API_KEY` | `503` | `ai_unconfigured` | Never leaks env info; manual form still calculates costs instantaneously. |
| Groq timeout (>10s) / upstream error | `504` / `502` | `timeout` / `upstream_error` | Releases unused cost reservation; falls back cleanly to manual form. |
| Invalid JSON / Zod schema mismatch | `422` | `invalid_json` / `schema_mismatch` | Reports the failed field cleanly; falls back to manual form. |
