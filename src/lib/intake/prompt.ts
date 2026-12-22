import { MODELS } from "@/data/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/types/workload";

const MODEL_MENU = MODELS.map(
  (m) => `- ${m.id} (provider: "${m.provider}", tier: ${m.providerTier})`,
).join("\n");

/**
 * System prompt for plain-English workload extraction.
 * Dynamically injects the exact catalog IDs from src/data/models.ts so prompt
 * and Zod schema never drift apart. Documented verbatim in PROMPTS.md.
 */
export const INTAKE_SYSTEM_PROMPT = `You convert a plain-English description of a team's LLM API workload into structured JSON lines for a cost calculator.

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
      "taskType": ${TASK_TYPES.map((t) => `"${t}"`).join(" | ")},
      "qualityRequirement": ${QUALITY_REQUIREMENTS.map((q) => `"${q}"`).join(" | ")},
      "repeatedPrefixShare": <number between 0 and 1>,
      "batchableShare": <number between 0 and 1>,
      "inferredFields": ["<field names you estimated rather than read verbatim>"]
    }
  ],
  "notes": "One short sentence noting any key assumptions you made."
}

Valid catalog models (use ONLY these exact provider + modelId pairs):
${MODEL_MENU}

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
6. Support multiple lines (e.g., a chat bot AND a nightly tagging job = 2 items in "lines"). Max 10 lines.`;

export function buildIntakeUserPrompt(description: string): string {
  return `Extract the structured workload lines from this description:\n\n"""\n${description}\n"""`;
}
