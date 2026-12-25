import type { WorkloadLineInput } from "@/types/workload";

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (safe >= 1000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(safe);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: safe > 0 && safe < 10 ? 2 : 0,
    maximumFractionDigits: safe > 0 && safe < 10 ? 2 : 0,
  }).format(safe);
}

export function formatUsdExact(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatPercent(ratio: number): string {
  return `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
}

/** Realistic example matching the assignment brief (support bot + nightly tagger). */
export const EXAMPLE_INTAKE_TEXT =
  "We run a customer support bot on GPT-4-class models, about 40k chats a month with a long system prompt, plus a nightly job that tags 200k support tickets.";

export const DEFAULT_WORKLOAD_LINES: WorkloadLineInput[] = [
  {
    id: "line-support-bot",
    label: "Support chat bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0,
  },
  {
    id: "line-ticket-tagger",
    label: "Nightly ticket tagger",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 500,
    avgOutputTokens: 80,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.25,
    batchableShare: 1.0,
  },
];

export const SPEND_BANDS = [
  "Under $500/mo",
  "$500 – $2,000/mo",
  "$2,000 – $10,000/mo",
  "$10,000 – $50,000/mo",
  "Over $50,000/mo",
] as const;

export const LEAD_STORAGE_KEY = "tokentrim_workload_v1";
export const MAX_INTAKE_INPUT_CHARS = 1_500;
