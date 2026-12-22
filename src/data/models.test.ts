import { describe, expect, it } from "vitest";
import { getModelById, getModelsByProvider, MODELS } from "@/data/models";
import { PROVIDER_IDS, TASK_TYPES } from "@/types/workload";

describe("model catalog integrity", () => {
  it("covers all 6 required providers with verified models", () => {
    for (const provider of PROVIDER_IDS) {
      const models = getModelsByProvider(provider);
      expect(models.length, `${provider} should have at least 2 active models`).toBeGreaterThanOrEqual(2);
    }
  });

  it("has unique model IDs and complete metadata", () => {
    const seen = new Set<string>();
    for (const model of MODELS) {
      expect(seen.has(model.id), `Duplicate model id: ${model.id}`).toBe(false);
      seen.add(model.id);

      expect(getModelById(model.id)?.id).toBe(model.id);
      expect(model.inputPer1M).toBeGreaterThan(0);
      expect(model.outputPer1M).toBeGreaterThan(0);
      expect(model.pricingSourceUrl).toMatch(/^https:\/\//);

      for (const task of TASK_TYPES) {
        expect(["frontier", "mid", "small"]).toContain(model.qualityTiers[task]);
      }

      if (model.caching.supported) {
        expect(model.caching.readPer1M).toBeLessThan(model.inputPer1M);
      }
      if (model.batch.supported) {
        expect(model.batch.discountRatio).toBeGreaterThan(0);
        expect(model.batch.discountRatio).toBeLessThan(1);
      }
    }
  });
});
