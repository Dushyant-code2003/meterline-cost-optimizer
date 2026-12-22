import { buildIntakeUserPrompt, INTAKE_SYSTEM_PROMPT } from "./prompt";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_TIMEOUT_MS = 10_000;

/**
 * Conservative per-1M token cost used for daily spend accounting.
 * Uses $0.59 / $0.79 (Llama 3.3 70B worst-case rates) so overriding GROQ_MODEL
 * with a larger model won't under-report spend against the $5/day hard cap.
 */
const CONSERVATIVE_INPUT_PER_1M_USD = 0.59;
const CONSERVATIVE_OUTPUT_PER_1M_USD = 0.79;

export interface GroqCallSuccess {
  ok: true;
  rawContent: string;
  model: string;
  estimatedCostUsd: number;
}

export interface GroqCallFailure {
  ok: false;
  errorCode: "timeout" | "upstream_error" | "empty_response";
  message: string;
  estimatedCostUsd: number;
}

export type GroqCallResult = GroqCallSuccess | GroqCallFailure;

interface GroqApiResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

function estimateCostUsd(promptTokens: number, completionTokens: number): number {
  return (
    (promptTokens / 1_000_000) * CONSERVATIVE_INPUT_PER_1M_USD +
    (completionTokens / 1_000_000) * CONSERVATIVE_OUTPUT_PER_1M_USD
  );
}

/**
 * Server-only Groq Chat Completions caller for plain-English workload intake.
 * NEVER import this module into a client component.
 */
export async function callGroqIntake(
  description: string,
  apiKey: string,
  model: string = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
): Promise<GroqCallResult> {
  try {
    const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTAKE_SYSTEM_PROMPT },
          { role: "user", content: buildIntakeUserPrompt(description) },
        ],
      }),
      signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        errorCode: "upstream_error",
        message:
          "The AI intake service returned an error. Please use the manual form below.",
        estimatedCostUsd: 0,
      };
    }

    const payload = (await response.json()) as GroqApiResponse;
    const rawContent = payload.choices?.[0]?.message?.content?.trim();
    const promptTokens = payload.usage?.prompt_tokens ?? 1200;
    const completionTokens = payload.usage?.completion_tokens ?? 500;
    const estimatedCostUsd = estimateCostUsd(promptTokens, completionTokens);

    if (!rawContent) {
      return {
        ok: false,
        errorCode: "empty_response",
        message:
          "The AI intake service returned an empty response. Please use the manual form below.",
        estimatedCostUsd,
      };
    }

    return {
      ok: true,
      rawContent,
      model,
      estimatedCostUsd,
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false,
      errorCode: isTimeout ? "timeout" : "upstream_error",
      message: isTimeout
        ? "The AI intake request timed out after 10 seconds. Please try again or use the manual form below."
        : "Could not reach the AI intake service. Please use the manual form below.",
      estimatedCostUsd: 0,
    };
  }
}
