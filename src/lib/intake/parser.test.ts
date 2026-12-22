import { describe, expect, it } from "vitest";
import { parseIntakeOutput } from "@/lib/intake/parser";

const validPayload = {
  lines: [
    {
      label: "Support chat bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.0,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "qualityRequirement", "repeatedPrefixShare"],
    },
    {
      label: "Nightly ticket tagger",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 500,
      avgOutputTokens: 80,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.2,
      batchableShare: 1.0,
      inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare", "batchableShare"],
    },
  ],
  notes: "Assumed GPT-4-class maps to GPT-6.3 Astra and nightly tagging is 100% batchable.",
};

describe("LLM intake output validation", () => {
  it("accepts valid structured multi-line JSON and preserves inferredFields", () => {
    const result = parseIntakeOutput(JSON.stringify(validPayload));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.lines).toHaveLength(2);
    expect(result.data.lines[0].id).toBe("ai-line-1");
    expect(result.data.lines[0].inferredFields).toContain("avgInputTokens");
    expect(result.data.lines[1].batchableShare).toBe(1.0);
  });

  it("strips accidental markdown json fences before parsing", () => {
    const fenced = "```json\n" + JSON.stringify(validPayload) + "\n```";
    const result = parseIntakeOutput(fenced);
    expect(result.ok).toBe(true);
  });

  it("rejects hallucinated model IDs with a clear fallback message", () => {
    const bad = {
      lines: [
        {
          ...validPayload.lines[0],
          modelId: "gpt-4-turbo-nonexistent",
        },
      ],
    };
    const result = parseIntakeOutput(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errorCode).toBe("schema_mismatch");
    expect(result.message).toContain("not in the supported catalog");
  });

  it("rejects mismatched provider/model pairs and out-of-range shares", () => {
    const mismatch = {
      lines: [
        {
          ...validPayload.lines[0],
          provider: "anthropic",
          modelId: "gpt-6.3-astra",
        },
      ],
    };
    expect(parseIntakeOutput(JSON.stringify(mismatch)).ok).toBe(false);

    const outOfRange = {
      lines: [
        {
          ...validPayload.lines[0],
          repeatedPrefixShare: 1.5,
        },
      ],
    };
    expect(parseIntakeOutput(JSON.stringify(outOfRange)).ok).toBe(false);
  });

  it("fails gracefully on unreadable non-JSON text", () => {
    const result = parseIntakeOutput("Sure! Here is your estimate: about $1,200/month.");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errorCode).toBe("invalid_json");
    expect(result.message).toContain("manual form");
  });
});
