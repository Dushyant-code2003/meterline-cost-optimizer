export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export type QualityTier = "frontier" | "mid" | "small";

export const QUALITY_TIER_RANK: Record<QualityTier, number> = {
  small: 1,
  mid: 2,
  frontier: 3,
};

export interface CachingConfig {
  /** True only when the provider publishes a reliable cache-read discount rate. */
  supported: boolean;
  type: "explicit" | "implicit" | "automatic_best_effort" | "none";
  /** USD per 1M input tokens written to cache (equals inputPer1M when no surcharge). */
  writePer1M: number;
  /** USD per 1M input tokens read from cache. */
  readPer1M: number;
  /** Minimum prefix length in tokens before caching activates. */
  minPrefixTokens: number;
  /** Optional explicit hourly storage fee per 1M tokens. */
  storagePer1MPerHour?: number;
  note: string;
}

export interface BatchConfig {
  /** True when 24h-deferrable workloads earn a published discount. */
  supported: boolean;
  /** Fraction deducted from standard token cost (e.g., 0.5 means 50% off). */
  discountRatio: number;
  /** True when batch discounts reliably stack on top of prompt caching. */
  stacksWithCaching: boolean;
  /** Human-readable mechanism label (e.g., "Batch API" or "Off-peak scheduling"). */
  label: string;
  note: string;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  displayName: string;
  providerTier: "flagship" | "mid" | "smallest";
  /** USD per 1M standard input tokens. */
  inputPer1M: number;
  /** USD per 1M standard output tokens. */
  outputPer1M: number;
  caching: CachingConfig;
  batch: BatchConfig;
  longContextThresholdTokens?: number;
  longContextNote?: string;
  qualityTiers: Record<TaskType, QualityTier>;
  pricingSourceUrl: string;
  checkedDate: string;
}

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that is a repeated prefix (0 to 1). */
  repeatedPrefixShare: number;
  /** Share of requests that can wait up to 24 hours (0 to 1). */
  batchableShare: number;
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  together: "Together AI (Llama)",
};
