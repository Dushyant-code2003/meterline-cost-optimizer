import { MODELS, getModelById } from "@/data/models";
import type { ModelSpec, QualityTier, WorkloadLineInput } from "@/types/workload";
import {
  ALREADY_OPTIMIZED_THRESHOLD_USD,
  HIGH_SAVINGS_CTA_THRESHOLD_USD,
  METERLINE_COMMITTED_DISCOUNT_RATIO,
} from "./constants";
import {
  getEligibleModelsForLine,
  selectModelSubstitutionStrategy,
  type ActiveModelSlice,
  type ModelSubstitutionOption,
  type StrategyOptionType,
} from "./levers";
import { applyCachingAndBatchToSlice, calculateModelMonthlyCost } from "./pricing";

export interface TopModelOption {
  modelId: string;
  displayName: string;
  providerLabel: string;
  qualityTier: QualityTier;
  monthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeOff: string;
}

export interface LineOptimizationResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  currentMonthlyCost: number;
  winningStrategy: StrategyOptionType;
  activeSlices: ActiveModelSlice[];
  downgradeOption: ModelSubstitutionOption;
  routingOption: ModelSubstitutionOption;
  /** Dollars saved from the winning model-substitution lever (downgrade OR routing). */
  downgradeSavings: number;
  routingSavings: number;
  cachingSavings: number;
  batchSavings: number;
  /** Public list-price optimized spend (excludes Meterline's 20%). */
  publicOptimizedMonthlyCost: number;
  publicMonthlySavings: number;
  publicAnnualSavings: number;
  /** Separate Meterline committed-capacity overlay (flat 20% off publicOptimizedMonthlyCost). */
  meterlineAdditionalMonthlySavings: number;
  withMeterlineMonthlyCost: number;
  totalWithMeterlineMonthlySavings: number;
  totalWithMeterlineAnnualSavings: number;
  reason: string;
  topOptions: TopModelOption[];
  leverNotes: {
    caching: string;
    batch: string;
    assumedCacheHitRate: number;
    lowVolumeCacheFlagged: boolean;
    warnings: string[];
  };
}

export type ReportSavingsTier = "already_optimized" | "standard" | "high_savings";

export interface LeverTotals {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  /** Shown separately — excluded from public savings thresholds. */
  meterlineCommitted: number;
}

export interface WorkloadOptimizationReport {
  lines: LineOptimizationResult[];
  currentMonthlyCost: number;
  publicOptimizedMonthlyCost: number;
  publicMonthlySavings: number;
  publicAnnualSavings: number;
  meterlineAdditionalMonthlySavings: number;
  withMeterlineMonthlyCost: number;
  totalWithMeterlineMonthlySavings: number;
  totalWithMeterlineAnnualSavings: number;
  leverTotals: LeverTotals;
  /** Strictly based on publicMonthlySavings (never Meterline's 20% discount). */
  tier: ReportSavingsTier;
  showPriceDropSignup: boolean;
  showMeterlineCallCta: boolean;
  leverOrderExplanation: string;
}

function buildTradeOffNote(
  model: ModelSpec,
  currentModel: ModelSpec,
  line: WorkloadLineInput,
): string {
  const tier = model.qualityTiers[line.taskType];
  if (model.id === currentModel.id) {
    return "Your current model — zero migration risk.";
  }
  const bits: string[] = [];
  if (tier === "frontier") {
    bits.push("Matches frontier quality for this task");
  } else if (tier === "mid") {
    bits.push("Strong mid-tier balance; verify edge cases on evals");
  } else {
    bits.push("Best for simple/structured inputs; less nuance on hard prompts");
  }
  if (!model.caching.supported) {
    bits.push("no guaranteed cache-hit SLA");
  } else if (model.caching.minPrefixTokens >= 4096) {
    bits.push(`implicit cache needs ≥${model.caching.minPrefixTokens} prefix tokens`);
  }
  if (!model.batch.stacksWithCaching && model.batch.supported) {
    bits.push("batch does not stack with caching");
  }
  return `${bits.join("; ")}.`;
}

function buildTopOptions(
  models: readonly ModelSpec[],
  currentModel: ModelSpec,
  currentMonthlyCost: number,
  line: WorkloadLineInput,
): TopModelOption[] {
  const eligible = getEligibleModelsForLine(models, line);
  const pool = eligible.length > 0 ? eligible : [currentModel];

  return [...pool]
    .map((model) => {
      const monthlyCost = calculateModelMonthlyCost(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      ).totalCost;
      return {
        modelId: model.id,
        displayName: model.displayName,
        providerLabel: model.providerLabel,
        qualityTier: model.qualityTiers[line.taskType],
        monthlyCost,
        monthlySavingsVsCurrent: currentMonthlyCost - monthlyCost,
        tradeOff: buildTradeOffNote(model, currentModel, line),
      };
    })
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);
}

function buildOneSentenceReason(
  currentModel: ModelSpec,
  winningStrategy: StrategyOptionType,
  downgradeOption: ModelSubstitutionOption,
  routingOption: ModelSubstitutionOption,
  cachingSavings: number,
  batchSavings: number,
  publicMonthlySavings: number,
  currentMonthlyCost: number,
): string {
  const pct =
    currentMonthlyCost > 0
      ? Math.round((publicMonthlySavings / currentMonthlyCost) * 100)
      : 0;

  if (publicMonthlySavings < 1) {
    return `${currentModel.displayName} is already well-matched to your quality bar and pricing levers, leaving minimal list-price savings.`;
  }

  if (winningStrategy === "downgrade") {
    const extras: string[] = [];
    if (cachingSavings >= 1) extras.push("prompt caching");
    if (batchSavings >= 1) extras.push("batch pricing");
    const extraSuffix = extras.length > 0 ? ` plus ${extras.join(" and ")}` : "";
    return `Switching from ${currentModel.displayName} to ${downgradeOption.targetModel.displayName}${extraSuffix} cuts this line by ~${pct}% while keeping your quality tier.`;
  }

  if (winningStrategy === "routing") {
    const sharePct = Math.round((routingOption.routedShare ?? 0) * 100);
    return `Routing ${sharePct}% of easy requests from ${currentModel.displayName} to ${routingOption.targetModel.displayName} beats a full downgrade and saves ~${pct}% overall.`;
  }

  if (cachingSavings >= batchSavings && cachingSavings > 0) {
    return `Staying on ${currentModel.displayName} and enabling prompt caching drives the bulk of your ~${pct}% savings.`;
  }
  return `Staying on ${currentModel.displayName} and shifting deferrable traffic to batch pricing drives the bulk of your ~${pct}% savings.`;
}

export function calculateLineOptimization(
  line: WorkloadLineInput,
  models: readonly ModelSpec[] = MODELS,
): LineOptimizationResult {
  const currentModel =
    models.find((m) => m.id === line.modelId) ?? getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown model id in cost engine: ${line.modelId}`);
  }

  const currentCost = calculateModelMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  ).totalCost;

  // Step 1: Compare Full Downgrade vs. Smart Routing (from current model) — never stack both!
  const substitution = selectModelSubstitutionStrategy(
    models,
    currentModel,
    currentCost,
    line,
  );

  // Step 2 & 3: Apply caching and batch strictly to the winning active model mix.
  let cachingSavings = 0;
  let batchSavings = 0;
  let publicOptimizedMonthlyCost = 0;
  let lowestCacheHitRate = 1;
  let lowVolumeCacheFlagged = false;
  const cachingNotes: string[] = [];
  const batchNotes: string[] = [];
  const warnings: string[] = [];

  for (const slice of substitution.activeSlices) {
    const sliceRequests = line.requestsPerMonth * slice.share;
    const result = applyCachingAndBatchToSlice(
      slice.model,
      sliceRequests,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.repeatedPrefixShare,
      line.batchableShare,
    );
    cachingSavings += result.cachingSavings;
    batchSavings += result.batchSavings;
    publicOptimizedMonthlyCost += result.finalCost;
    lowestCacheHitRate = Math.min(lowestCacheHitRate, result.assumedCacheHitRate);
    lowVolumeCacheFlagged = lowVolumeCacheFlagged || result.lowVolumeCacheFlagged;

    const prefixLabel =
      substitution.activeSlices.length > 1
        ? `${slice.model.displayName} (${Math.round(slice.share * 100)}%): `
        : "";
    cachingNotes.push(`${prefixLabel}${result.cachingNote}`);
    batchNotes.push(`${prefixLabel}${result.batchNote}`);

    if (
      slice.model.longContextThresholdTokens &&
      line.avgInputTokens > slice.model.longContextThresholdTokens &&
      slice.model.longContextNote
    ) {
      warnings.push(`${slice.model.displayName}: ${slice.model.longContextNote}`);
    }
  }

  const downgradeSavings =
    substitution.winningStrategy === "downgrade" ? substitution.winningSavings : 0;
  const routingSavings =
    substitution.winningStrategy === "routing" ? substitution.winningSavings : 0;

  const publicMonthlySavings = Math.max(0, currentCost - publicOptimizedMonthlyCost);
  const publicAnnualSavings = publicMonthlySavings * 12;

  // Step 4: Separate Meterline committed-capacity overlay (flat 20% off list price).
  const meterlineAdditionalMonthlySavings =
    publicOptimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT_RATIO;
  const withMeterlineMonthlyCost =
    publicOptimizedMonthlyCost - meterlineAdditionalMonthlySavings;
  const totalWithMeterlineMonthlySavings =
    currentCost - withMeterlineMonthlyCost;
  const totalWithMeterlineAnnualSavings = totalWithMeterlineMonthlySavings * 12;

  return {
    lineId: line.id,
    label: line.label,
    currentModel,
    currentMonthlyCost: currentCost,
    winningStrategy: substitution.winningStrategy,
    activeSlices: substitution.activeSlices,
    downgradeOption: substitution.downgradeOption,
    routingOption: substitution.routingOption,
    downgradeSavings,
    routingSavings,
    cachingSavings,
    batchSavings,
    publicOptimizedMonthlyCost,
    publicMonthlySavings,
    publicAnnualSavings,
    meterlineAdditionalMonthlySavings,
    withMeterlineMonthlyCost,
    totalWithMeterlineMonthlySavings,
    totalWithMeterlineAnnualSavings,
    reason: buildOneSentenceReason(
      currentModel,
      substitution.winningStrategy,
      substitution.downgradeOption,
      substitution.routingOption,
      cachingSavings,
      batchSavings,
      publicMonthlySavings,
      currentCost,
    ),
    topOptions: buildTopOptions(models, currentModel, currentCost, line),
    leverNotes: {
      caching: cachingNotes.join(" "),
      batch: batchNotes.join(" "),
      assumedCacheHitRate: lowestCacheHitRate,
      lowVolumeCacheFlagged,
      warnings,
    },
  };
}

export function calculateWorkloadReport(
  lines: readonly WorkloadLineInput[],
  models: readonly ModelSpec[] = MODELS,
): WorkloadOptimizationReport {
  const results = lines.map((line) => calculateLineOptimization(line, models));

  const currentMonthlyCost = results.reduce((sum, r) => sum + r.currentMonthlyCost, 0);
  const publicOptimizedMonthlyCost = results.reduce(
    (sum, r) => sum + r.publicOptimizedMonthlyCost,
    0,
  );
  const publicMonthlySavings = Math.max(0, currentMonthlyCost - publicOptimizedMonthlyCost);
  const publicAnnualSavings = publicMonthlySavings * 12;

  const meterlineAdditionalMonthlySavings = results.reduce(
    (sum, r) => sum + r.meterlineAdditionalMonthlySavings,
    0,
  );
  const withMeterlineMonthlyCost =
    publicOptimizedMonthlyCost - meterlineAdditionalMonthlySavings;
  const totalWithMeterlineMonthlySavings =
    currentMonthlyCost - withMeterlineMonthlyCost;
  const totalWithMeterlineAnnualSavings = totalWithMeterlineMonthlySavings * 12;

  const leverTotals: LeverTotals = {
    downgrade: results.reduce((sum, r) => sum + r.downgradeSavings, 0),
    routing: results.reduce((sum, r) => sum + r.routingSavings, 0),
    caching: results.reduce((sum, r) => sum + r.cachingSavings, 0),
    batch: results.reduce((sum, r) => sum + r.batchSavings, 0),
    meterlineCommitted: meterlineAdditionalMonthlySavings,
  };

  // CRITICAL: Thresholds use PUBLIC list-price savings only, NEVER Meterline's 20%.
  let tier: ReportSavingsTier = "standard";
  if (publicMonthlySavings < ALREADY_OPTIMIZED_THRESHOLD_USD) {
    tier = "already_optimized";
  } else if (publicMonthlySavings > HIGH_SAVINGS_CTA_THRESHOLD_USD) {
    tier = "high_savings";
  }

  return {
    lines: results,
    currentMonthlyCost,
    publicOptimizedMonthlyCost,
    publicMonthlySavings,
    publicAnnualSavings,
    meterlineAdditionalMonthlySavings,
    withMeterlineMonthlyCost,
    totalWithMeterlineMonthlySavings,
    totalWithMeterlineAnnualSavings,
    leverTotals,
    tier,
    showPriceDropSignup: tier === "already_optimized",
    showMeterlineCallCta: tier === "high_savings",
    leverOrderExplanation:
      "1) Compare Full Downgrade vs. Smart Routing from your current model and pick the single better eligible option (never stacked). 2) Apply prompt caching on the winning model mix (respecting TTL writes, token floors, and storage fees). 3) Apply batch pricing to deferrable traffic (disjoint from caching when providers don't stack). 4) Show Meterline's flat 20% committed-use discount separately — excluded from the $50 and $1,000 thresholds.",
  };
}
