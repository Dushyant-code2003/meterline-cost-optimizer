import { z } from "zod";
import { MODEL_BY_ID } from "@/data/models";
import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
} from "@/types/workload";

export const providerIdSchema = z.enum(PROVIDER_IDS);
export const taskTypeSchema = z.enum(TASK_TYPES);
export const qualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);

export const workloadLineSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().trim().min(1).max(120),
    provider: providerIdSchema,
    modelId: z.string().min(1).max(120),
    requestsPerMonth: z.number().finite().int().min(1).max(500_000_000),
    avgInputTokens: z.number().finite().int().min(1).max(1_000_000),
    avgOutputTokens: z.number().finite().int().min(0).max(500_000),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
  })
  .superRefine((line, ctx) => {
    const model = MODEL_BY_ID.get(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Unknown model id: ${line.modelId}`,
      });
      return;
    }
    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["provider"],
        message: `Model ${line.modelId} belongs to provider ${model.provider}, not ${line.provider}`,
      });
    }
  });

export const workloadInputSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(20),
});

export type ValidatedWorkloadLine = z.infer<typeof workloadLineSchema>;
export type ValidatedWorkloadInput = z.infer<typeof workloadInputSchema>;
