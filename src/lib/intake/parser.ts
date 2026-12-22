import { z } from "zod";
import { MODEL_BY_ID } from "@/data/models";
import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLineInput,
} from "@/types/workload";

export const INFERABLE_FIELDS = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchableShare",
] as const;

export type InferableField = (typeof INFERABLE_FIELDS)[number];

const inferableFieldSet = new Set<string>(INFERABLE_FIELDS);

export const rawIntakeLineSchema = z
  .object({
    label: z.string().trim().min(1).max(120),
    provider: z.enum(PROVIDER_IDS),
    modelId: z.string().trim().min(1).max(120),
    requestsPerMonth: z.number().finite().int().min(1).max(500_000_000),
    avgInputTokens: z.number().finite().int().min(1).max(1_000_000),
    avgOutputTokens: z.number().finite().int().min(0).max(500_000),
    taskType: z.enum(TASK_TYPES),
    qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
    inferredFields: z.array(z.string()).default([]),
  })
  .superRefine((line, ctx) => {
    const model = MODEL_BY_ID.get(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Model '${line.modelId}' is not in the supported catalog.`,
      });
      return;
    }
    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["provider"],
        message: `Model '${line.modelId}' belongs to '${model.provider}', not '${line.provider}'.`,
      });
    }
  });

export const rawIntakeResponseSchema = z.object({
  lines: z.array(rawIntakeLineSchema).min(1).max(10),
  notes: z.string().max(400).optional(),
});

export interface ExtractedWorkloadLine extends WorkloadLineInput {
  inferredFields: InferableField[];
}

export interface ParsedIntakeData {
  lines: ExtractedWorkloadLine[];
  notes: string;
}

export type IntakeParseResult =
  | { ok: true; data: ParsedIntakeData }
  | { ok: false; errorCode: "invalid_json" | "schema_mismatch"; message: string };

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Strictly validates raw LLM output against the catalog + Zod schema.
 * Never silently fabricates or repairs invalid numbers/models — fails loudly
 * so the UI falls back cleanly to the manual form.
 */
export function parseIntakeOutput(rawText: string): IntakeParseResult {
  const cleaned = stripCodeFences(rawText);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      errorCode: "invalid_json",
      message:
        "The AI parser returned unreadable JSON. Please fill in or adjust the manual form below.",
    };
  }

  const result = rawIntakeResponseSchema.safeParse(parsedJson);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const fieldPath = firstIssue?.path?.length ? firstIssue.path.join(".") : "output";
    return {
      ok: false,
      errorCode: "schema_mismatch",
      message: `The AI output failed validation (${fieldPath}: ${firstIssue?.message ?? "invalid value"}). Falling back to the manual form.`,
    };
  }

  const lines: ExtractedWorkloadLine[] = result.data.lines.map((line, index) => ({
    id: `ai-line-${index + 1}`,
    label: line.label,
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
    inferredFields: Array.from(
      new Set(line.inferredFields.filter((f): f is InferableField => inferableFieldSet.has(f))),
    ),
  }));

  return {
    ok: true,
    data: {
      lines,
      notes:
        result.data.notes?.trim() ||
        "Review and edit any highlighted inferred values before calculating costs.",
    },
  };
}
