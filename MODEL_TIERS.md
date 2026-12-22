# Model Quality Tiers

Each model is mapped to a quality tier (`frontier`, `mid`, or `small`) **per task type**, so a downgrade recommendation only proposes models whose capability meets the user's selected quality bar (`must stay frontier`, `good enough is fine`, or `cheapest that works`).

## Tier Definitions
- **`frontier` (Rank 3):** Top-tier reasoning, instruction following, coding, or multi-step reliability. Required when the user selects *"must stay frontier"*.
- **`mid` (Rank 2):** Strong production quality for everyday SaaS tasks at 3x–10x lower cost. Eligible for *"good enough is fine"* and *"cheapest that works"*.
- **`small` (Rank 1):** Fast, high-throughput, low-cost models best suited for structured classification, extraction, short summaries, and simple routing targets. Eligible for *"cheapest that works"* (and for *"good enough is fine"* only on tasks where small models demonstrably excel, such as classification/extraction).

## Public Reference Sources
- **LMArena (Chatbot Arena) Text & Coding Leaderboards:** https://huggingface.co/spaces/lmarena-ai/chatbot-arena-leaderboard (blind human preference Elo — Dec 2026: GPT-6.3 Astra ~1549, Gemini 4 Carbon ~1525, Claude Fable 5.2 / Opus 5.5 ~1504–1507)
- **Artificial Analysis Intelligence Index v5.1:** https://artificialanalysis.ai/ (composite intelligence, speed, and latency rankings — Dec 2026 apex tie between Claude Fable 5.2 and GPT-6.3 Astra)
- **Provider Documentation:**
  - OpenAI models: https://platform.openai.com/docs/models
  - Anthropic models: https://docs.claude.com
  - Google Gemini models: https://ai.google.dev/gemini-api/docs/models
  - Mistral models: https://docs.mistral.ai/getting-started/models/
  - DeepSeek models: https://api-docs.deepseek.com/quick_start/pricing
  - Together AI serverless Llama models: https://docs.together.ai/docs/serverless-models

## Provider Coverage Note (18 Verified Models Across 6 Providers)
- **OpenAI (3):** `gpt-6.3-astra` (flagship), `gpt-6.2-sol` (mid), `gpt-6-luna` (smallest)
- **Anthropic (4):** `claude-fable-5.2` (flagship), `claude-opus-5.6` (flagship), `claude-sonnet-5.6` (mid), `claude-haiku-5.5` (smallest)
- **Google Gemini (3):** `gemini-4-carbon` (flagship), `gemini-4-hydrogen` (mid), `gemini-3.5-flash-lite` (smallest)
- **Mistral (3):** `mistral-large-4` (flagship), `mistral-small-4` (mid), `ministral-3-3b` (smallest)
- **DeepSeek (2 — see note below):** `deepseek-v4-pro` (flagship), `deepseek-flash` (mid & smallest role)
- **Together AI / Open-Weight Meta Llama (3):** `meta-llama/Llama-3.1-405B-Instruct-Turbo` (flagship), `meta-llama/Llama-4-Maverick` (mid), `meta-llama/Llama-3.2-3B-Instruct-Turbo` (smallest)
- **Total:** `3 + 4 + 3 + 3 + 2 + 3 = 18` active models.

> **Why DeepSeek has 2 models instead of 3:** As of December 2026 (`https://api-docs.deepseek.com/quick_start/pricing`), DeepSeek retired legacy aliases (`deepseek-chat`, `deepseek-reasoner`) and consolidated its official API lineup to exactly **two** active endpoints: `deepseek-v4-pro` (flagship) and `deepseek-flash` (served by `DeepSeek-V4.1-Flash-1214`, handling both mid-tier and smallest/high-throughput workloads). Rather than fabricating a discontinued or nonexistent third tier, we list both active models accurately.

## Quality Tier Matrix by Task Type

| Model | Provider | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-step |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `gpt-6.3-astra` | OpenAI | frontier | frontier | frontier | frontier | frontier | frontier |
| `claude-fable-5.2` | Anthropic | frontier | frontier | frontier | frontier | frontier | frontier |
| `claude-opus-5.6` | Anthropic | frontier | frontier | frontier | frontier | frontier | frontier |
| `gemini-4-carbon` | Google | frontier | frontier | frontier | frontier | frontier | frontier |
| `mistral-large-4` | Mistral | mid | frontier | frontier | mid | frontier | mid |
| `deepseek-v4-pro` | DeepSeek | mid | frontier | frontier | frontier | mid | frontier |
| `meta-llama/Llama-3.1-405B-Instruct-Turbo` | Together AI | mid | frontier | mid | mid | mid | mid |
| `gpt-6.2-sol` | OpenAI | mid | frontier | frontier | mid | frontier | mid |
| `claude-sonnet-5.6` | Anthropic | mid | frontier | frontier | frontier | frontier | mid |
| `gemini-4-hydrogen` | Google | mid | frontier | mid | mid | mid | mid |
| `meta-llama/Llama-4-Maverick` | Together AI | mid | mid | mid | mid | mid | small |
| `mistral-small-4` | Mistral | small | mid | mid | small | mid | small |
| `deepseek-flash` | DeepSeek | small | mid | mid | mid | mid | small |
| `gpt-6-luna` | OpenAI | small | mid | small | small | small | small |
| `claude-haiku-5.5` | Anthropic | small | mid | small | small | small | small |
| `gemini-3.5-flash-lite` | Google | small | mid | small | small | small | small |
| `ministral-3-3b` | Mistral | small | small | small | small | small | small |
| `meta-llama/Llama-3.2-3B-Instruct-Turbo` | Together AI | small | small | small | small | small | small |

## Minimum Required Tier per User Quality Setting

| User Quality Requirement | Default Minimum Tier | Classification/Extraction Override |
| --- | :---: | :---: |
| `must_stay_frontier` | `frontier` | `frontier` |
| `good_enough` | `mid` | `mid` |
| `cheapest_that_works` | `small` | `small` |

> **Why this matters:** A user running `classification/extraction` with *"good enough is fine"* doesn't need a $40/1M-output frontier model — `mid` tier (e.g., `gpt-6-luna`, `claude-haiku-5.5`, `mistral-small-4`, or `deepseek-flash`) handles structured JSON tagging reliably. Conversely, `agentic/multi-step` and `code generation` keep small models strictly in the `small` tier so *"good enough is fine"* never silently degrades a complex coding agent to a 3B model.

## Where I Had to Use Judgment
1. **Mistral Large 4 MoE (`$0.70 / $2.10`):** MoE inference makes it dramatically cheaper than proprietary frontier peers. On `classification/extraction`, `summarisation`, and `RAG/Q&A` I placed it at `frontier`, but kept it at `mid` for open-ended `chat`, `code generation`, and `agentic/multi-step` where LMArena and Artificial Analysis show a measurable gap behind GPT-6.3 Astra, Claude Fable 5.2, and Gemini 4 Carbon.
2. **Claude Sonnet 5.6 on `code generation`:** Anthropic's Sonnet line consistently outperforms its price-tier peers on coding benchmarks and developer preference, so I elevated it to `frontier` for `code generation` while keeping it `mid` for general chat/agentic work.
3. **DeepSeek-V4-Pro (`deepseek-v4-pro`):** Strong reasoning/coding performance earns `frontier` on `code generation` and `agentic/multi-step`, while remaining `mid` on general `chat` and `RAG/Q&A` where instruction tone and hallucination discipline vary more by domain.
4. **DeepSeek Flash (`deepseek-flash`):** Because DeepSeek consolidated into 2 models, `deepseek-flash` acts as both a strong mid-value option for `classification/extraction`, `summarisation`, `code generation`, and `RAG/Q&A` (`mid`) and a fast budget option elsewhere (`small`).
5. **Llama 3.1 405B Instruct Turbo:** Despite flagship pricing on Together AI (`$3.50 / $3.50`), an older dense 405B open-weight model trails December 2026 closed frontier leaders on LMArena/Artificial Analysis, so it sits at `mid` for most tasks — a realistic example of why "expensive" does not automatically mean "frontier."
6. **Conservative tie-breaking:** When public benchmark evidence is missing for a specific niche task (e.g., `Llama 4 Maverick` on multi-step tool use), the model is downgraded one tier rather than promoted.
