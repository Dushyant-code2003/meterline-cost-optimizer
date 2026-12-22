import type { QualityRequirement, QualityTier, TaskType } from "@/types/workload";

/** Fictional Meterline committed-use discount (flat 20% off post-optimization list price). */
export const METERLINE_COMMITTED_DISCOUNT_RATIO = 0.2;

/** Thresholds evaluated STRICTLY against public list-price savings (excluding Meterline's 20%). */
export const ALREADY_OPTIMIZED_THRESHOLD_USD = 50;
export const HIGH_SAVINGS_CTA_THRESHOLD_USD = 1_000;

/**
 * Conservative effective cache hit rate for repeated prefixes.
 * The remaining 5% represents TTL refreshes / cold cache writes priced at writePer1M.
 */
export const DEFAULT_CACHE_HIT_RATE = 0.95;

/** Average hours per calendar month used for explicit cache storage fees (24 * 365 / 12). */
export const HOURS_PER_MONTH = 730;

/** Minimum model quality tier required for each user quality setting. */
export const REQUIRED_TIER_BY_QUALITY: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: "frontier",
  good_enough: "mid",
  cheapest_that_works: "small",
};

/**
 * Documented share of "easy" requests assumed safe to route to a small model.
 * Conservative defaults grounded in typical SaaS traffic skew.
 */
export const ROUTING_EASY_SPLIT_BY_TASK: Record<TaskType, number> = {
  classification_extraction: 0.5,
  chat: 0.35,
  summarisation: 0.3,
  rag_qa: 0.25,
  code_generation: 0.15,
  agentic_multistep: 0.1,
};

export const ROUTING_SPLIT_RATIONALE: Record<TaskType, string> = {
  classification_extraction:
    "Half of tagging/extraction requests are unambiguous single-label or template inputs.",
  chat:
    "Roughly 35% of support/chat turns are greetings, FAQ lookups, or short clarifications.",
  summarisation:
    "About 30% of summarisation jobs cover short, well-structured inputs where small models retain key points.",
  rag_qa:
    "Around 25% of RAG queries have a single verbatim answer span in the retrieved chunk.",
  code_generation:
    "Only ~15% of coding prompts are boilerplate, types, or comment updates safe for a small model.",
  agentic_multistep:
    "Only ~10% of agentic turns are simple single-tool routing or status checks.",
};
