import {
  QUALITY_TIER_RANK,
  type ModelSpec,
  type WorkloadLineInput,
} from "@/types/workload";
import {
  REQUIRED_TIER_BY_QUALITY,
  ROUTING_EASY_SPLIT_BY_TASK,
  ROUTING_SPLIT_RATIONALE,
} from "./constants";
import { calculateModelMonthlyCost } from "./pricing";

export type StrategyOptionType = "downgrade" | "routing" | "keep_current";

export interface ModelSubstitutionOption {
  type: "downgrade" | "routing";
  eligible: boolean;
  status: "selected" | "compared_not_selected" | "ineligible";
  monthlyCost: number;
  monthlySavings: number;
  /** Primary target model (downgrade model, or small routing target). */
  targetModel: ModelSpec;
  /** Present only for routing: share of requests sent to targetModel (0–1). */
  routedShare?: number;
  reason: string;
}

export interface ActiveModelSlice {
  model: ModelSpec;
  share: number;
  role: "full" | "retained_current" | "routed_small";
}

export function getEligibleModelsForLine(
  models: readonly ModelSpec[],
  line: WorkloadLineInput,
): ModelSpec[] {
  const requiredTier = REQUIRED_TIER_BY_QUALITY[line.qualityRequirement];
  const requiredRank = QUALITY_TIER_RANK[requiredTier];

  return models.filter(
    (model) => QUALITY_TIER_RANK[model.qualityTiers[line.taskType]] >= requiredRank,
  );
}

export function evaluateDowngradeOption(
  models: readonly ModelSpec[],
  currentModel: ModelSpec,
  currentMonthlyCost: number,
  line: WorkloadLineInput,
): ModelSubstitutionOption {
  const eligibleModels = getEligibleModelsForLine(models, line);
  const candidates = eligibleModels.length > 0 ? eligibleModels : [currentModel];

  let cheapestModel = candidates[0];
  let cheapestCost = calculateModelMonthlyCost(
    cheapestModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  ).totalCost;

  for (const candidate of candidates.slice(1)) {
    const candidateCost = calculateModelMonthlyCost(
      candidate,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    ).totalCost;
    if (candidateCost < cheapestCost) {
      cheapestModel = candidate;
      cheapestCost = candidateCost;
    }
  }

  if (cheapestCost >= currentMonthlyCost || cheapestModel.id === currentModel.id) {
    return {
      type: "downgrade",
      eligible: true,
      status: "compared_not_selected",
      monthlyCost: currentMonthlyCost,
      monthlySavings: 0,
      targetModel: currentModel,
      reason: `${currentModel.displayName} is already the cheapest model meeting the '${REQUIRED_TIER_BY_QUALITY[line.qualityRequirement]}' tier for this task.`,
    };
  }

  return {
    type: "downgrade",
    eligible: true,
    status: "compared_not_selected",
    monthlyCost: cheapestCost,
    monthlySavings: currentMonthlyCost - cheapestCost,
    targetModel: cheapestModel,
    reason: `Switch 100% of requests to ${cheapestModel.displayName} (${cheapestModel.qualityTiers[line.taskType]} tier for ${line.taskType.replaceAll("_", " ")}).`,
  };
}

export function evaluateRoutingOption(
  models: readonly ModelSpec[],
  currentModel: ModelSpec,
  currentMonthlyCost: number,
  line: WorkloadLineInput,
): ModelSubstitutionOption {
  const easySplit = ROUTING_EASY_SPLIT_BY_TASK[line.taskType];
  const rationale = ROUTING_SPLIT_RATIONALE[line.taskType];

  // Pick the cheapest overall model in the catalog as the small routing target.
  let smallModel = models[0];
  let smallModelCost = calculateModelMonthlyCost(
    smallModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  ).totalCost;

  for (const candidate of models.slice(1)) {
    const candidateCost = calculateModelMonthlyCost(
      candidate,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    ).totalCost;
    if (candidateCost < smallModelCost) {
      smallModel = candidate;
      smallModelCost = candidateCost;
    }
  }

  const routedCost =
    currentMonthlyCost * (1 - easySplit) + smallModelCost * easySplit;
  const savings = Math.max(0, currentMonthlyCost - routedCost);

  if (line.qualityRequirement === "must_stay_frontier") {
    return {
      type: "routing",
      eligible: false,
      status: "ineligible",
      monthlyCost: routedCost,
      monthlySavings: savings,
      targetModel: smallModel,
      routedShare: easySplit,
      reason: `What-if only: quality is set to 'must stay frontier', so routing ${Math.round(easySplit * 100)}% of requests to ${smallModel.displayName} is not auto-selected.`,
    };
  }

  if (smallModel.id === currentModel.id || savings <= 0) {
    return {
      type: "routing",
      eligible: true,
      status: "compared_not_selected",
      monthlyCost: currentMonthlyCost,
      monthlySavings: 0,
      targetModel: currentModel,
      routedShare: 0,
      reason: `${currentModel.displayName} is already as cheap as or cheaper than the smallest routing target.`,
    };
  }

  return {
    type: "routing",
    eligible: true,
    status: "compared_not_selected",
    monthlyCost: routedCost,
    monthlySavings: savings,
    targetModel: smallModel,
    routedShare: easySplit,
    reason: `Route ${Math.round(easySplit * 100)}% of easy requests to ${smallModel.displayName} and keep ${Math.round((1 - easySplit) * 100)}% on ${currentModel.displayName}. ${rationale}`,
  };
}

export interface SubstitutionComparisonResult {
  winningStrategy: StrategyOptionType;
  winningSavings: number;
  activeSlices: ActiveModelSlice[];
  downgradeOption: ModelSubstitutionOption;
  routingOption: ModelSubstitutionOption;
}

/**
 * Compares Full Downgrade vs. Smart Routing (from current model) side by side.
 * NEVER stacks downgrade and routing together — the single better eligible
 * option wins, and the losing option is marked "compared_not_selected".
 */
export function selectModelSubstitutionStrategy(
  models: readonly ModelSpec[],
  currentModel: ModelSpec,
  currentMonthlyCost: number,
  line: WorkloadLineInput,
): SubstitutionComparisonResult {
  const downgradeOption = evaluateDowngradeOption(
    models,
    currentModel,
    currentMonthlyCost,
    line,
  );
  const routingOption = evaluateRoutingOption(
    models,
    currentModel,
    currentMonthlyCost,
    line,
  );

  const downgradeGain = downgradeOption.eligible ? downgradeOption.monthlySavings : 0;
  const routingGain = routingOption.eligible ? routingOption.monthlySavings : 0;

  // Prefer downgrade on exact ties because a single model is simpler to operate.
  if (downgradeGain <= 0 && routingGain <= 0) {
    return {
      winningStrategy: "keep_current",
      winningSavings: 0,
      activeSlices: [{ model: currentModel, share: 1, role: "full" }],
      downgradeOption,
      routingOption,
    };
  }

  if (routingGain > downgradeGain && routingOption.routedShare) {
    routingOption.status = "selected";
    return {
      winningStrategy: "routing",
      winningSavings: routingGain,
      activeSlices: [
        {
          model: currentModel,
          share: 1 - routingOption.routedShare,
          role: "retained_current",
        },
        {
          model: routingOption.targetModel,
          share: routingOption.routedShare,
          role: "routed_small",
        },
      ],
      downgradeOption,
      routingOption,
    };
  }

  downgradeOption.status = "selected";
  return {
    winningStrategy: "downgrade",
    winningSavings: downgradeGain,
    activeSlices: [{ model: downgradeOption.targetModel, share: 1, role: "full" }],
    downgradeOption,
    routingOption,
  };
}
