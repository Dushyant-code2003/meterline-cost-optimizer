import type { ModelSpec } from "@/types/workload";
import { HOURS_PER_MONTH, resolveCacheHitRate } from "./constants";

export interface RawMonthlyCost {
  inputCost: number;
  outputCost: number;
  totalCost: number;
}

export function calculateModelMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): RawMonthlyCost {
  const inputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM = (requestsPerMonth * avgOutputTokens) / 1_000_000;

  const inputCost = inputTokensM * model.inputPer1M;
  const outputCost = outputTokensM * model.outputPer1M;

  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

export interface CachingCalculation {
  applied: boolean;
  /** Maximum caching savings if applied to 100% of requests in this slice. */
  fullSliceSavings: number;
  /** Volume-adjusted hit rate used (0.95 high, 0.80 medium, 0.50 low). */
  assumedCacheHitRate: number;
  /** True when low/medium volume triggers a cold-TTL caveat. */
  lowVolumeFlagged: boolean;
  note: string;
}

/**
 * Computes conservative prompt-caching savings for a single active model slice.
 * Accounts for volume-aware TTL hit rates, cache-write surcharges (e.g., 1.25x TTL writes),
 * minimum prefix floors (e.g., Gemini 4's 4,096-token floor), and explicit hourly storage fees.
 */
export function calculateSliceCaching(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  repeatedPrefixShare: number,
): CachingCalculation {
  const hitAssumption = resolveCacheHitRate(requestsPerMonth);

  if (repeatedPrefixShare <= 0) {
    return {
      applied: false,
      fullSliceSavings: 0,
      assumedCacheHitRate: hitAssumption.hitRate,
      lowVolumeFlagged: false,
      note: "No repeated prefix specified.",
    };
  }

  if (!model.caching.supported) {
    return {
      applied: false,
      fullSliceSavings: 0,
      assumedCacheHitRate: hitAssumption.hitRate,
      lowVolumeFlagged: false,
      note: model.caching.note,
    };
  }

  const prefixTokens = avgInputTokens * repeatedPrefixShare;
  if (prefixTokens < model.caching.minPrefixTokens) {
    return {
      applied: false,
      fullSliceSavings: 0,
      assumedCacheHitRate: hitAssumption.hitRate,
      lowVolumeFlagged: hitAssumption.flagged,
      note: `Repeated prefix (${Math.round(prefixTokens)} tok) is below ${model.displayName}'s ${model.caching.minPrefixTokens}-token caching minimum.`,
    };
  }

  const effectivePrefixRate =
    hitAssumption.hitRate * model.caching.readPer1M +
    (1 - hitAssumption.hitRate) * model.caching.writePer1M;

  const totalPrefixTokensM = (requestsPerMonth * prefixTokens) / 1_000_000;
  const grossSavings = totalPrefixTokensM * (model.inputPer1M - effectivePrefixRate);

  const storageFee = model.caching.storagePer1MPerHour
    ? (prefixTokens / 1_000_000) * model.caching.storagePer1MPerHour * HOURS_PER_MONTH
    : 0;

  const netSavings = grossSavings - storageFee;
  if (netSavings <= 0) {
    return {
      applied: false,
      fullSliceSavings: 0,
      assumedCacheHitRate: hitAssumption.hitRate,
      lowVolumeFlagged: hitAssumption.flagged,
      note: storageFee > 0
        ? `Explicit cache storage (~$${storageFee.toFixed(2)}/mo) exceeds read savings at this volume.`
        : "Cache write overhead offsets read savings at this configuration.",
    };
  }

  const storageSuffix = storageFee > 0 ? ` Net of ~$${storageFee.toFixed(2)}/mo storage.` : "";
  return {
    applied: true,
    fullSliceSavings: netSavings,
    assumedCacheHitRate: hitAssumption.hitRate,
    lowVolumeFlagged: hitAssumption.flagged,
    note: `${Math.round(prefixTokens)}-token prefix. ${hitAssumption.explanation}${storageSuffix}`,
  };
}

export interface SlicePricingResult {
  rawCost: number;
  cachingSavings: number;
  batchSavings: number;
  finalCost: number;
  assumedCacheHitRate: number;
  lowVolumeCacheFlagged: boolean;
  cachingNote: string;
  batchNote: string;
}

/**
 * Applies caching and batch strictly without double-counting:
 * - If provider supports stacking (OpenAI, Anthropic, Google, DeepSeek off-peak):
 *   batch discount applies to the post-cache cost of the batchable share.
 * - If provider does NOT guarantee stacking (Mistral, Together AI):
 *   caching applies only to real-time traffic (1 - batchableShare), and batch
 *   applies only to uncached batchable traffic (batchableShare).
 */
export function applyCachingAndBatchToSlice(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
  batchableShare: number,
): SlicePricingResult {
  const raw = calculateModelMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
  );
  const caching = calculateSliceCaching(
    model,
    requestsPerMonth,
    avgInputTokens,
    repeatedPrefixShare,
  );

  const clampedBatchShare = Math.min(1, Math.max(0, batchableShare));
  const realtimeShare = 1 - clampedBatchShare;

  if (!model.batch.supported || clampedBatchShare <= 0) {
    const cachingSavings = Math.min(raw.totalCost, caching.fullSliceSavings);
    return {
      rawCost: raw.totalCost,
      cachingSavings,
      batchSavings: 0,
      finalCost: Math.max(0, raw.totalCost - cachingSavings),
      assumedCacheHitRate: caching.assumedCacheHitRate,
      lowVolumeCacheFlagged: caching.lowVolumeFlagged,
      cachingNote: caching.note,
      batchNote: clampedBatchShare <= 0 ? "No 24h-deferrable traffic specified." : model.batch.note,
    };
  }

  if (model.batch.stacksWithCaching) {
    const cachingSavings = Math.min(raw.totalCost, caching.fullSliceSavings);
    const postCacheCost = Math.max(0, raw.totalCost - cachingSavings);
    const batchSavings = postCacheCost * clampedBatchShare * model.batch.discountRatio;
    return {
      rawCost: raw.totalCost,
      cachingSavings,
      batchSavings,
      finalCost: Math.max(0, raw.totalCost - cachingSavings - batchSavings),
      assumedCacheHitRate: caching.assumedCacheHitRate,
      lowVolumeCacheFlagged: caching.lowVolumeFlagged,
      cachingNote: caching.note,
      batchNote: `${model.batch.label} (${Math.round(model.batch.discountRatio * 100)}% off) applied to post-cache cost of ${Math.round(clampedBatchShare * 100)}% deferrable traffic.`,
    };
  }

  // Non-stacking provider: strictly disjoint real-time (cached) vs batch (uncached) traffic.
  const cachingSavings = Math.min(
    raw.totalCost * realtimeShare,
    caching.fullSliceSavings * realtimeShare,
  );
  const batchSavings = raw.totalCost * clampedBatchShare * model.batch.discountRatio;
  return {
    rawCost: raw.totalCost,
    cachingSavings,
    batchSavings,
    finalCost: Math.max(0, raw.totalCost - cachingSavings - batchSavings),
    assumedCacheHitRate: caching.assumedCacheHitRate,
    lowVolumeCacheFlagged: caching.lowVolumeFlagged,
    cachingNote: caching.applied
      ? `${caching.note} Applied only to ${Math.round(realtimeShare * 100)}% real-time share (non-stacking with batch).`
      : caching.note,
    batchNote: `${model.batch.label} (${Math.round(model.batch.discountRatio * 100)}% off) applied to ${Math.round(clampedBatchShare * 100)}% uncached deferrable share.`,
  };
}
