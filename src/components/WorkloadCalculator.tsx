"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getModelsByProvider, MODEL_BY_ID } from "@/data/models";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import {
  DEFAULT_WORKLOAD_LINES,
  EXAMPLE_INTAKE_TEXT,
  LEAD_STORAGE_KEY,
  MAX_INTAKE_INPUT_CHARS,
} from "@/lib/format";
import { workloadInputSchema } from "@/lib/schemas/workload";
import {
  PROVIDER_IDS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
  type ProviderId,
  type WorkloadLineInput,
} from "@/types/workload";
import { LeadCaptureCard } from "./LeadCaptureCard";
import { ResultsView } from "./ResultsView";

type InferredMap = Record<string, string[]>;

function InferredBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      Inferred
    </span>
  );
}

function createEmptyLine(index: number): WorkloadLineInput {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload line ${index}`,
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 25_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.3,
    batchableShare: 0,
  };
}

interface StoredWorkloadSnapshot {
  lines: WorkloadLineInput[];
  intakeText: string;
}

const DEFAULT_SNAPSHOT: StoredWorkloadSnapshot = {
  lines: DEFAULT_WORKLOAD_LINES,
  intakeText: "",
};

const STORAGE_EVENT = "tokentrim-storage-change";

function subscribeToStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function readRawSnapshot(): string | null {
  try {
    return window.localStorage.getItem(LEAD_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeSnapshot(next: StoredWorkloadSnapshot): void {
  try {
    window.localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors gracefully.
  }
}

function parseSnapshot(raw: string | null): StoredWorkloadSnapshot {
  if (!raw) return DEFAULT_SNAPSHOT;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredWorkloadSnapshot>;
    let lines = DEFAULT_WORKLOAD_LINES;
    if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
      const check = workloadInputSchema.safeParse({ lines: parsed.lines });
      if (check.success) {
        lines = check.data.lines;
      }
    }
    const intakeText = typeof parsed.intakeText === "string" ? parsed.intakeText : "";
    return { lines, intakeText };
  } catch {
    return DEFAULT_SNAPSHOT;
  }
}

export function WorkloadCalculator() {
  const rawStored = useSyncExternalStore(
    subscribeToStorage,
    readRawSnapshot,
    () => null,
  );
  const stored = useMemo(() => parseSnapshot(rawStored), [rawStored]);
  const lines = stored.lines;
  const intakeText = stored.intakeText;

  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeNote, setIntakeNote] = useState<string | null>(null);
  const [inferredByLine, setInferredByLine] = useState<InferredMap>({});
  // Review gate: after AI extracts fields, user MUST review/edit before cost calculates.
  const [needsReview, setNeedsReview] = useState(false);

  const setLines = useCallback(
    (updater: WorkloadLineInput[] | ((prev: WorkloadLineInput[]) => WorkloadLineInput[])) => {
      const nextLines = typeof updater === "function" ? updater(lines) : updater;
      writeSnapshot({ lines: nextLines, intakeText });
    },
    [lines, intakeText],
  );

  const setIntakeText = useCallback(
    (nextText: string) => {
      writeSnapshot({ lines, intakeText: nextText });
    },
    [lines],
  );

  const validation = useMemo(() => workloadInputSchema.safeParse({ lines }), [lines]);
  const report = useMemo(() => {
    if (!validation.success || needsReview) return null;
    return calculateWorkloadReport(validation.data.lines);
  }, [validation, needsReview]);

  function clearInferred(lineId: string, field: string) {
    setInferredByLine((prev) => {
      const existing = prev[lineId];
      if (!existing || !existing.includes(field)) return prev;
      const next = existing.filter((f) => f !== field);
      return { ...prev, [lineId]: next };
    });
  }

  function updateLine<K extends keyof WorkloadLineInput>(
    lineId: string,
    field: K,
    value: WorkloadLineInput[K],
  ) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        if (field === "provider") {
          const nextProvider = value as ProviderId;
          const providerModels = getModelsByProvider(nextProvider);
          return {
            ...line,
            provider: nextProvider,
            modelId: providerModels[0]?.id ?? line.modelId,
          };
        }
        return { ...line, [field]: value };
      }),
    );
    clearInferred(lineId, String(field));
    if (field === "provider") {
      clearInferred(lineId, "modelId");
    }
  }

  function addLine() {
    setLines((prev) => [...prev, createEmptyLine(prev.length + 1)]);
  }

  function removeLine(lineId: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== lineId) : prev));
    setInferredByLine((prev) => {
      const copy = { ...prev };
      delete copy[lineId];
      return copy;
    });
  }

  function resetExample() {
    writeSnapshot({
      lines: DEFAULT_WORKLOAD_LINES,
      intakeText: EXAMPLE_INTAKE_TEXT,
    });
    setInferredByLine({});
    setIntakeError(null);
    setIntakeNote(null);
    setNeedsReview(false);
  }

  async function handleIntakeSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = intakeText.trim();
    if (!trimmed) {
      setIntakeError("Describe your workload first, or edit the manual form below.");
      return;
    }

    setIntakeLoading(true);
    setIntakeError(null);
    setIntakeNote(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        lines?: Array<WorkloadLineInput & { inferredFields?: string[] }>;
        notes?: string;
        message?: string;
      };

      if (!response.ok || !payload.ok || !payload.lines?.length) {
        setIntakeError(
          payload.message ||
            "Could not parse your description right now. Please use the manual form below.",
        );
        return;
      }

      const nextInferred: InferredMap = {};
      const nextLines: WorkloadLineInput[] = payload.lines.map((item) => {
        if (item.inferredFields?.length) {
          nextInferred[item.id] = item.inferredFields;
        }
        return {
          id: item.id,
          label: item.label,
          provider: item.provider,
          modelId: item.modelId,
          requestsPerMonth: item.requestsPerMonth,
          avgInputTokens: item.avgInputTokens,
          avgOutputTokens: item.avgOutputTokens,
          taskType: item.taskType,
          qualityRequirement: item.qualityRequirement,
          repeatedPrefixShare: item.repeatedPrefixShare,
          batchableShare: item.batchableShare,
        };
      });

      setLines(nextLines);
      setInferredByLine(nextInferred);
      setIntakeNote(
        payload.notes ||
          "Review and edit any highlighted inferred fields before calculating your breakdown.",
      );
      // Enforce the required review step BEFORE any cost is calculated.
      setNeedsReview(true);
    } catch {
      setIntakeError(
        "Could not reach the AI intake service. Falling back to the manual form below.",
      );
    } finally {
      setIntakeLoading(false);
    }
  }

  const totalInferredCount = Object.values(inferredByLine).reduce(
    (sum, list) => sum + list.length,
    0,
  );

  return (
    <div className="space-y-8">
      {/* Step 1: Plain-English AI Intake */}
      <section
        aria-labelledby="intake-heading"
        className="rounded-3xl border border-[#dce4e0] bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Optional AI intake
            </div>
            <h2
              id="intake-heading"
              className="mt-1 text-lg font-semibold tracking-tight text-[#0e1c17]"
            >
              Describe your LLM workload in plain English
            </h2>
            <p className="mt-0.5 text-sm text-[#475b53]">
              We extract structured fields for your review — cost math stays 100% deterministic code.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIntakeText(EXAMPLE_INTAKE_TEXT);
              setIntakeError(null);
            }}
            className="rounded-lg border border-[#cfd9d4] bg-[#f8faf9] px-3 py-1.5 text-xs font-medium text-[#1d2f28] transition hover:bg-[#eff3f1]"
          >
            Use example
          </button>
        </div>

        <form onSubmit={handleIntakeSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="plain-english-intake" className="sr-only">
              Describe your LLM workload
            </label>
            <textarea
              id="plain-english-intake"
              rows={3}
              maxLength={MAX_INTAKE_INPUT_CHARS}
              placeholder={EXAMPLE_INTAKE_TEXT}
              value={intakeText}
              onChange={(e) => setIntakeText(e.target.value)}
              className="w-full rounded-2xl border border-[#cfd9d4] bg-[#fbfdfc] p-4 text-sm text-[#0e1c17] placeholder:text-[#6f827a] focus:border-emerald-700 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-[#475b53] tabular-nums">
              {intakeText.length}/{MAX_INTAKE_INPUT_CHARS} chars
            </span>
            <button
              type="submit"
              disabled={intakeLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0e1c17] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {intakeLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Parsing workload...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  Fill form with AI
                </>
              )}
            </button>
          </div>
        </form>

        <div aria-live="polite" className="mt-3 space-y-2">
          {intakeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p>{intakeError}</p>
            </div>
          )}

          {intakeNote && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <div>
                  <p className="font-medium">
                    Extracted {lines.length} workload {lines.length === 1 ? "line" : "lines"}
                    {totalInferredCount > 0 ? ` (${totalInferredCount} inferred values marked in amber)` : ""}.
                  </p>
                  <p className="text-xs text-emerald-900">{intakeNote}</p>
                </div>
              </div>
              {needsReview && (
                <button
                  type="button"
                  onClick={() => setNeedsReview(false)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                  Looks good — calculate savings
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Step 2: Structured Multi-line Workload Form */}
      <section aria-labelledby="workload-form-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="workload-form-heading"
              className="text-lg font-semibold tracking-tight text-[#0e1c17]"
            >
              Your workload lines
            </h2>
            <p className="text-xs text-[#475b53]">
              Saved automatically in your browser across page reloads.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetExample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfd9d4] bg-white px-3 py-1.5 text-xs font-medium text-[#1d2f28] transition hover:bg-[#eff3f1]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset example
            </button>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add line
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {lines.map((line, index) => {
            const providerModels = getModelsByProvider(line.provider);
            const selectedModel = MODEL_BY_ID.get(line.modelId);
            const inferred = new Set(inferredByLine[line.id] ?? []);

            return (
              <div
                key={line.id}
                className="rounded-2xl border border-[#dce4e0] bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor={`label-${line.id}`}
                      className="sr-only"
                    >
                      Workload name for line {index + 1}
                    </label>
                    <input
                      id={`label-${line.id}`}
                      type="text"
                      value={line.label}
                      onChange={(e) => updateLine(line.id, "label", e.target.value)}
                      className="w-full max-w-sm rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-base font-semibold text-[#0e1c17] hover:border-[#cfd9d4] focus:border-emerald-700 focus:bg-white"
                    />
                  </div>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      aria-label={`Remove ${line.label}`}
                      className="rounded-lg p-1.5 text-[#475b53] transition hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`provider-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Provider
                      <InferredBadge show={inferred.has("provider")} />
                    </label>
                    <select
                      id={`provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) =>
                        updateLine(line.id, "provider", e.target.value as ProviderId)
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 text-sm text-[#0e1c17]"
                    >
                      {PROVIDER_IDS.map((pid) => (
                        <option key={pid} value={pid}>
                          {PROVIDER_LABELS[pid]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`model-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Current model
                      <InferredBadge show={inferred.has("modelId")} />
                    </label>
                    <select
                      id={`model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) => updateLine(line.id, "modelId", e.target.value)}
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 text-sm text-[#0e1c17]"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </select>
                    {selectedModel && (
                      <p className="mt-1 font-mono text-[10px] text-[#475b53]">
                        In ${selectedModel.inputPer1M} · Out ${selectedModel.outputPer1M} per 1M tok
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`task-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Task type
                      <InferredBadge show={inferred.has("taskType")} />
                    </label>
                    <select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "taskType",
                          e.target.value as WorkloadLineInput["taskType"],
                        )
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 text-sm text-[#0e1c17]"
                    >
                      {TASK_TYPES.map((task) => (
                        <option key={task} value={task}>
                          {TASK_TYPE_LABELS[task]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`requests-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Requests / month
                      <InferredBadge show={inferred.has("requestsPerMonth")} />
                    </label>
                    <input
                      id={`requests-${line.id}`}
                      type="number"
                      min={1}
                      max={500_000_000}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "requestsPerMonth",
                          Math.max(1, Number.parseInt(e.target.value || "1", 10)),
                        )
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 font-mono text-sm text-[#0e1c17] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`input-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Avg input tokens / req
                      <InferredBadge show={inferred.has("avgInputTokens")} />
                    </label>
                    <input
                      id={`input-${line.id}`}
                      type="number"
                      min={1}
                      max={1_000_000}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "avgInputTokens",
                          Math.max(1, Number.parseInt(e.target.value || "1", 10)),
                        )
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 font-mono text-sm text-[#0e1c17] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`output-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Avg output tokens / req
                      <InferredBadge show={inferred.has("avgOutputTokens")} />
                    </label>
                    <input
                      id={`output-${line.id}`}
                      type="number"
                      min={0}
                      max={500_000}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "avgOutputTokens",
                          Math.max(0, Number.parseInt(e.target.value || "0", 10)),
                        )
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 font-mono text-sm text-[#0e1c17] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`quality-${line.id}`}
                      className="mb-1 block text-xs font-medium text-[#475b53]"
                    >
                      Quality requirement
                      <InferredBadge show={inferred.has("qualityRequirement")} />
                    </label>
                    <select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "qualityRequirement",
                          e.target.value as WorkloadLineInput["qualityRequirement"],
                        )
                      }
                      className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3 py-2 text-sm text-[#0e1c17]"
                    >
                      {QUALITY_REQUIREMENTS.map((q) => (
                        <option key={q} value={q}>
                          {QUALITY_REQUIREMENT_LABELS[q]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`prefix-${line.id}`}
                      className="mb-1 flex items-center justify-between text-xs font-medium text-[#475b53]"
                    >
                      <span>
                        Repeated prefix
                        <InferredBadge show={inferred.has("repeatedPrefixShare")} />
                      </span>
                      <span className="font-mono text-[#0e1c17] tabular-nums">
                        {Math.round(line.repeatedPrefixShare * 100)}%
                      </span>
                    </label>
                    <input
                      id={`prefix-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(line.repeatedPrefixShare * 100)}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "repeatedPrefixShare",
                          Number(e.target.value) / 100,
                        )
                      }
                      className="mt-1.5 w-full accent-emerald-700"
                    />
                    <p className="text-[10px] text-[#475b53]">
                      System prompt / shared context (for caching)
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`batch-${line.id}`}
                      className="mb-1 flex items-center justify-between text-xs font-medium text-[#475b53]"
                    >
                      <span>
                        Can wait up to 24h
                        <InferredBadge show={inferred.has("batchableShare")} />
                      </span>
                      <span className="font-mono text-[#0e1c17] tabular-nums">
                        {Math.round(line.batchableShare * 100)}%
                      </span>
                    </label>
                    <input
                      id={`batch-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(line.batchableShare * 100)}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "batchableShare",
                          Number(e.target.value) / 100,
                        )
                      }
                      className="mt-1.5 w-full accent-emerald-700"
                    />
                    <p className="text-[10px] text-[#475b53]">
                      Deferrable jobs (for batch / off-peak pricing)
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!validation.success && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            Please fix invalid field values before calculating (
            {validation.error.issues[0]?.message}).
          </div>
        )}

        {needsReview && (
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/60 p-5 sm:flex-row">
            <p className="text-sm text-amber-950">
              <strong>Review required:</strong> confirm or edit any amber <strong>Inferred</strong> fields above before running the cost engine.
            </p>
            <button
              type="button"
              onClick={() => setNeedsReview(false)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Calculate savings
            </button>
          </div>
        )}
      </section>

      {/* Step 3: Instant Results + Post-results Lead Capture */}
      {report && validation.success && (
        <ResultsView
          report={report}
          shareSlot={<LeadCaptureCard lines={validation.data.lines} report={report} />}
        />
      )}
    </div>
  );
}
