import { describe, expect, it } from "vitest";
import {
  applyCachingAndBatchToSlice,
  calculateLineOptimization,
  calculateModelMonthlyCost,
  calculateWorkloadReport,
  resolveCacheHitRate,
} from "@/lib/cost-engine";
import { getModelById } from "@/data/models";
import { workloadLineSchema } from "@/lib/schemas/workload";
import type { WorkloadLineInput } from "@/types/workload";

const baseLine: WorkloadLineInput = {
  id: "line-1",
  label: "Support chat bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0.25,
};

describe("deterministic cost engine", () => {
  it("calculates exact baseline monthly cost from published token prices", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    // 40k * 2000 = 80M input ($8/M = $640); 40k * 500 = 20M output ($40/M = $800)
    const cost = calculateModelMonthlyCost(astra, 40_000, 2_000, 500);
    expect(cost.inputCost).toBeCloseTo(640, 6);
    expect(cost.outputCost).toBeCloseTo(800, 6);
    expect(cost.totalCost).toBeCloseTo(1440, 6);
  });

  it("enforces must_stay_frontier without auto-downgrading or auto-routing below frontier", () => {
    const line: WorkloadLineInput = {
      ...baseLine,
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };
    const result = calculateLineOptimization(line);

    for (const slice of result.activeSlices) {
      expect(slice.model.qualityTiers.chat).toBe("frontier");
    }
    expect(result.routingOption.eligible).toBe(false);
    expect(result.routingOption.status).toBe("ineligible");
    expect(result.routingSavings).toBe(0);
    expect(result.routingOption.monthlySavings).toBeGreaterThan(0); // shown as what-if only
  });

  it("never double-counts levers and applies caching on the winning model (not the replaced model)", () => {
    const result = calculateLineOptimization(baseLine);
    const sumOfPublicLevers =
      result.downgradeSavings +
      result.routingSavings +
      result.cachingSavings +
      result.batchSavings;

    expect(result.currentMonthlyCost - sumOfPublicLevers).toBeCloseTo(
      result.publicOptimizedMonthlyCost,
      6,
    );
    expect(result.winningStrategy).toBe("downgrade");
    expect(result.routingOption.status).toBe("compared_not_selected");
    expect(result.routingSavings).toBe(0);

    // Caching on replaced gpt-6.3-astra alone would be much larger than caching on Llama/mid target.
    const rawAstraCaching = (40_000 * 1_200) / 1_000_000 * (8.0 - (0.95 * 0.4 + 0.05 * 10.0));
    expect(result.cachingSavings).toBeLessThan(rawAstraCaching);
  });

  it("keeps caching and batch strictly disjoint on non-stacking providers like Mistral", () => {
    const line: WorkloadLineInput = {
      id: "mistral-line",
      label: "Nightly Mistral doc summary",
      provider: "mistral",
      modelId: "mistral-large-4",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 300,
      taskType: "summarisation",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.6,
    };
    const result = calculateLineOptimization(line);
    // Mistal Large 4 is the cheapest frontier summarisation model? Check invariant directly.
    const expectedSum =
      result.downgradeSavings +
      result.routingSavings +
      result.cachingSavings +
      result.batchSavings;
    expect(result.currentMonthlyCost - expectedSum).toBeCloseTo(
      result.publicOptimizedMonthlyCost,
      6,
    );
    if (!result.activeSlices[0].model.batch.stacksWithCaching) {
      // With 60% batchable, caching may apply only to the 40% real-time portion.
      const model = result.activeSlices[0].model;
      const fullCachePotential =
        ((100_000 * 1_000) / 1_000_000) *
        (model.inputPer1M - (0.95 * model.caching.readPer1M + 0.05 * model.caching.writePer1M));
      expect(result.cachingSavings).toBeCloseTo(fullCachePotential * 0.4, 6);
    }
  });

  it("selects smart routing over full downgrade when already on the cheapest mid-tier model", () => {
    // Llama 4 Maverick is the cheapest 'mid' model for chat ($0.27 / $0.85).
    // Full downgrade saves $0; routing 35% of easy chat turns to Llama 3.2 3B ($0.06 / $0.06) wins!
    const line: WorkloadLineInput = {
      id: "routing-wins",
      label: "Mid-tier chat assistant",
      provider: "together",
      modelId: "meta-llama/Llama-4-Maverick",
      requestsPerMonth: 500_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };
    const result = calculateLineOptimization(line);

    expect(result.winningStrategy).toBe("routing");
    expect(result.routingOption.status).toBe("selected");
    expect(result.downgradeOption.status).toBe("compared_not_selected");
    expect(result.downgradeSavings).toBe(0);
    expect(result.routingSavings).toBeGreaterThan(50);
    expect(result.activeSlices).toHaveLength(2);
    expect(result.activeSlices[0].role).toBe("retained_current");
    expect(result.activeSlices[1].role).toBe("routed_small");
  });

  it("bases the <$50 already-optimized rule strictly on public savings, ignoring Meterline's 20%", () => {
    // User already spends ~$400/mo on Llama 3.2 3B with 0% batch & 0% prefix.
    // Meterline's 20% would look like ~$80/mo savings, which MUST NOT flip this out of <$50!
    const line: WorkloadLineInput = {
      id: "already-optimal",
      label: "Lean ticket classifier",
      provider: "together",
      modelId: "meta-llama/Llama-3.2-3B-Instruct-Turbo",
      requestsPerMonth: 5_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 333,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    };
    const report = calculateWorkloadReport([line]);

    expect(report.currentMonthlyCost).toBeCloseTo(399.9, 1);
    expect(report.publicMonthlySavings).toBe(0);
    expect(report.meterlineAdditionalMonthlySavings).toBeGreaterThan(50);
    expect(report.tier).toBe("already_optimized");
    expect(report.showPriceDropSignup).toBe(true);
    expect(report.showMeterlineCallCta).toBe(false);
  });

  it("triggers the >$1,000 high-savings Meterline CTA strictly from public savings", () => {
    const report = calculateWorkloadReport([baseLine]);
    expect(report.publicMonthlySavings).toBeGreaterThan(1_000);
    expect(report.tier).toBe("high_savings");
    expect(report.showMeterlineCallCta).toBe(true);
    expect(report.showPriceDropSignup).toBe(false);
  });

  it("does not invent caching savings for Together AI serverless or short Gemini 4 prefixes", () => {
    const togetherLine: WorkloadLineInput = {
      id: "together-no-cache",
      label: "Open-weight batch",
      provider: "together",
      modelId: "meta-llama/Llama-3.2-3B-Instruct-Turbo",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchableShare: 0,
    };
    const togetherResult = calculateLineOptimization(togetherLine);
    expect(togetherResult.cachingSavings).toBe(0);

    const geminiShortPrefix: WorkloadLineInput = {
      id: "gemini-floor",
      label: "Short-prefix frontier chat",
      provider: "google",
      modelId: "gemini-4-carbon",
      requestsPerMonth: 10_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5, // 1,500 tokens < 4,096 floor
      batchableShare: 0,
    };
    const geminiResult = calculateLineOptimization(geminiShortPrefix);
    expect(geminiResult.cachingSavings).toBe(0);
    expect(geminiResult.leverNotes.caching).toContain("4096");
  });

  it("returns up to 3 top model options sorted by monthly cost with a one-sentence reason", () => {
    const result = calculateLineOptimization(baseLine);
    expect(result.topOptions).toHaveLength(3);
    expect(result.topOptions[0].monthlyCost).toBeLessThanOrEqual(
      result.topOptions[1].monthlyCost,
    );
    expect(result.topOptions[1].monthlyCost).toBeLessThanOrEqual(
      result.topOptions[2].monthlyCost,
    );
    expect(result.reason.length).toBeGreaterThan(20);
  });

  it("matches hand-calculated caching + batch math on Claude Sonnet 5.6", () => {
    const sonnet = getModelById("claude-sonnet-5.6")!;
    // 100,000 req/mo (~137 req/hr -> 95% cache hit rate, 5% TTL writes)
    // Input: 400M * $2.00 = $800.00 | Output: 50M * $10.00 = $500.00 | Raw = $1,300.00
    // Prefix: 2,000 tok (50% of 4,000) -> 200M prefix tok
    // Effective prefix rate: 0.95 * $0.10 + 0.05 * $2.50 = $0.22 / M
    // Cache savings: 200 * ($2.00 - $0.22) = $356.00 -> Post-cache = $944.00
    // Batch (40% share, 50% off, stacks with caching): $944.00 * 0.40 * 0.50 = $188.80
    // Final cost: $944.00 - $188.80 = $755.20
    const res = applyCachingAndBatchToSlice(sonnet, 100_000, 4_000, 500, 0.5, 0.4);
    expect(res.assumedCacheHitRate).toBe(0.95);
    expect(res.lowVolumeCacheFlagged).toBe(false);
    expect(res.rawCost).toBeCloseTo(1300.0, 6);
    expect(res.cachingSavings).toBeCloseTo(356.0, 6);
    expect(res.batchSavings).toBeCloseTo(188.8, 6);
    expect(res.finalCost).toBeCloseTo(755.2, 6);
  });

  it("lowers and flags the assumed cache hit rate for low-volume workloads", () => {
    expect(resolveCacheHitRate(100_000).hitRate).toBe(0.95);
    expect(resolveCacheHitRate(100_000).flagged).toBe(false);

    expect(resolveCacheHitRate(40_000).hitRate).toBe(0.8);
    expect(resolveCacheHitRate(40_000).flagged).toBe(true);

    const lowVol = resolveCacheHitRate(5_000);
    expect(lowVol.hitRate).toBe(0.5);
    expect(lowVol.flagged).toBe(true);
    expect(lowVol.explanation).toContain("Low-volume warning");

    const sonnet = getModelById("claude-sonnet-5.6")!;
    const res = applyCachingAndBatchToSlice(sonnet, 5_000, 4_000, 500, 0.5, 0);
    expect(res.assumedCacheHitRate).toBe(0.5);
    expect(res.lowVolumeCacheFlagged).toBe(true);
    expect(res.cachingNote).toContain("50% cache hit rate");
  });

  it("validates workload lines with Zod and rejects mismatched provider/model pairs", () => {
    const valid = workloadLineSchema.safeParse(baseLine);
    expect(valid.success).toBe(true);

    const mismatched = workloadLineSchema.safeParse({
      ...baseLine,
      provider: "anthropic",
      modelId: "gpt-6.3-astra",
    });
    expect(mismatched.success).toBe(false);

    const unknown = workloadLineSchema.safeParse({
      ...baseLine,
      modelId: "gpt-99-fake",
    });
    expect(unknown.success).toBe(false);
  });
});
