import { AlertTriangle, ArrowRight, CheckCircle2, Info, Sparkles, TrendingDown } from "lucide-react";
import type { LineOptimizationResult, WorkloadOptimizationReport } from "@/lib/cost-engine";
import { formatUsd, formatUsdExact } from "@/lib/format";
import { LeverChart } from "./LeverChart";

function TierBadge({ tier }: { tier: "frontier" | "mid" | "small" }) {
  const styles = {
    frontier: "bg-slate-900 text-white",
    mid: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    small: "bg-sky-50 text-sky-800 border border-sky-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${styles[tier]}`}>
      {tier}
    </span>
  );
}

function LineBreakdownCard({ line }: { line: LineOptimizationResult }) {
  const winningLabel =
    line.winningStrategy === "downgrade"
      ? `Switch to ${line.downgradeOption.targetModel.displayName}`
      : line.winningStrategy === "routing"
        ? `Route ${Math.round((line.routingOption.routedShare ?? 0) * 100)}% to ${line.routingOption.targetModel.displayName}`
        : `Keep ${line.currentModel.displayName}`;

  const runnerUp =
    line.winningStrategy === "downgrade"
      ? line.routingOption
      : line.winningStrategy === "routing"
        ? line.downgradeOption
        : line.routingOption;

  const runnerUpTitle = runnerUp.type === "routing" ? "Smart routing" : "Full downgrade";

  return (
    <article className="rounded-2xl border border-[#dce4e0] bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#edf2ef] pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-[#0e1c17]">{line.label}</h4>
            <span className="rounded-full bg-[#eff3f1] px-2.5 py-0.5 font-mono text-[11px] text-[#475b53]">
              {line.currentModel.displayName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-[#475b53]">
            <span className="font-mono tabular-nums">{formatUsdExact(line.currentMonthlyCost)}/mo</span>
            <ArrowRight className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span className="font-medium text-[#0e1c17]">{winningLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              save {formatUsdExact(line.publicMonthlySavings)}/mo
            </span>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#475b53]">
            Public optimised
          </p>
          <p className="font-mono text-xl font-bold text-[#0e1c17] tabular-nums">
            {formatUsdExact(line.publicOptimizedMonthlyCost)}
            <span className="text-xs font-normal text-[#475b53]">/mo</span>
          </p>
        </div>
      </div>

      {/* Required one-sentence reason per line */}
      <p className="mt-4 text-sm leading-relaxed text-[#1d2f28]">{line.reason}</p>

      {/* Runner-up comparison ("compared, not selected" / ineligible what-if) */}
      <div className="mt-4 rounded-xl border border-[#e3eae7] bg-[#f8faf9] p-3.5 text-xs text-[#475b53]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#0e1c17]">
            {runnerUpTitle}: {formatUsd(runnerUp.monthlySavings)}/mo potential
          </span>
          <span className="rounded-full border border-[#cfd9d4] bg-white px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-[#475b53]">
            {runnerUp.status === "ineligible" ? "what-if only" : "compared, not selected"}
          </span>
        </div>
        <p className="mt-1 leading-relaxed">{runnerUp.reason}</p>
      </div>

      {/* Transparent cache & batch notes / low-volume / long-context caveats */}
      <div className="mt-3 space-y-2 text-xs">
        <div
          className={`flex items-start gap-2 rounded-lg px-3 py-2 ${
            line.leverNotes.lowVolumeCacheFlagged
              ? "bg-amber-50 text-amber-900 border border-amber-200"
              : "bg-[#f3f7f5] text-[#475b53]"
          }`}
        >
          {line.leverNotes.lowVolumeCacheFlagged ? (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#475b53]" aria-hidden="true" />
          )}
          <p className="leading-relaxed">
            <span className="font-semibold">Caching:</span> {line.leverNotes.caching}
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-[#f3f7f5] px-3 py-2 text-[#475b53]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#475b53]" aria-hidden="true" />
          <p className="leading-relaxed">
            <span className="font-semibold">Batch:</span> {line.leverNotes.batch}
          </p>
        </div>

        {line.leverNotes.warnings.map((warning) => (
          <div
            key={warning}
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <p>{warning}</p>
          </div>
        ))}
      </div>

      {/* Top 3 model options comparison */}
      <div className="mt-5">
        <h5 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#475b53]">
          Top 3 eligible model options
        </h5>
        <div className="overflow-x-auto rounded-xl border border-[#e3eae7]">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#e3eae7] bg-[#f8faf9] text-[#475b53]">
                <th className="px-3 py-2 font-semibold">Model</th>
                <th className="px-3 py-2 font-semibold">Quality tier</th>
                <th className="px-3 py-2 font-semibold text-right">Monthly cost</th>
                <th className="px-3 py-2 font-semibold">Trade-off</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2ef]">
              {line.topOptions.map((opt) => (
                <tr key={opt.modelId} className="bg-white">
                  <td className="px-3 py-2.5 font-medium text-[#0e1c17]">
                    {opt.displayName}
                    <span className="block text-[11px] font-normal text-[#475b53]">
                      {opt.providerLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <TierBadge tier={opt.qualityTier} />
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0e1c17]">
                    {formatUsdExact(opt.monthlyCost)}
                    {opt.monthlySavingsVsCurrent > 0.5 && (
                      <span className="block text-[11px] text-emerald-700">
                        -{formatUsdExact(opt.monthlySavingsVsCurrent)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#475b53]">{opt.tradeOff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
}

export function ResultsView({
  report,
  isPublicShare = false,
  shareSlot,
}: {
  report: WorkloadOptimizationReport;
  isPublicShare?: boolean;
  shareSlot?: React.ReactNode;
}) {
  const reductionPct =
    report.currentMonthlyCost > 0
      ? Math.round((report.publicMonthlySavings / report.currentMonthlyCost) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Big Headline Metrics */}
      <section
        aria-label="Savings summary"
        className="overflow-hidden rounded-3xl border border-[#dce4e0] bg-white shadow-sm"
      >
        <div className="grid grid-cols-1 divide-y divide-[#e6eeea] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#475b53]">
              Current monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#0e1c17] tabular-nums sm:text-4xl">
              {formatUsd(report.currentMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-[#475b53]">
              Published list rates · {report.lines.length} workload{" "}
              {report.lines.length === 1 ? "line" : "lines"}
            </p>
          </div>

          <div className="p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#475b53]">
              Optimised monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#0e1c17] tabular-nums sm:text-4xl">
              {formatUsd(report.publicOptimizedMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-[#475b53]">
              Public list-price levers only ({reductionPct}% lower)
            </p>
          </div>

          <div className="bg-[#0e1c17] p-6 text-white sm:p-7">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              Annual savings
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
              {formatUsd(report.publicAnnualSavings)}
            </p>
            <p className="mt-1 text-xs text-emerald-100/80">
              {formatUsd(report.publicMonthlySavings)}/month before Meterline
            </p>
          </div>
        </div>

        {/* Separate Meterline 20% Committed Capacity Overlay */}
        <div className="flex flex-col gap-3 border-t border-[#e6eeea] bg-[#f4f8f6] px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-start gap-2.5 text-sm">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#0e1c17]">
                With Meterline committed capacity (flat 20% off list price)
              </p>
              <p className="text-xs text-[#475b53]">
                Shown separately from public list-price savings and excluded from the $50 / $1,000 rules.
              </p>
            </div>
          </div>
          <div className="shrink-0 font-mono text-sm tabular-nums sm:text-right">
            <span className="font-bold text-emerald-800">
              +{formatUsd(report.meterlineAdditionalMonthlySavings)}/mo
            </span>
            <span className="block text-xs text-[#475b53]">
              Total: {formatUsd(report.withMeterlineMonthlyCost)}/mo (
              {formatUsd(report.totalWithMeterlineAnnualSavings)}/yr saved)
            </span>
          </div>
        </div>
      </section>

      {/* Honest <$50 banner OR High-savings >$1,000 Meterline offer */}
      {report.showPriceDropSignup && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <h3 className="font-semibold">Your stack is already well-optimized</h3>
            <p className="leading-relaxed text-emerald-900">
              Public list-price changes save under <strong>$50/month</strong> (
              {formatUsdExact(report.publicMonthlySavings)}/mo). We won&apos;t invent savings just to look impressive — sign up below and we&apos;ll email you when providers drop prices for your stack.
            </p>
          </div>
        </div>
      )}

      {report.showMeterlineCallCta && (
        <div className="flex flex-col gap-4 rounded-2xl border border-emerald-800 bg-[#0e1c17] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
              High-savings workload · Over $1,000/mo identified
            </span>
            <h3 className="text-lg font-semibold tracking-tight">
              Capture {formatUsd(report.totalWithMeterlineAnnualSavings)}/yr with Meterline
            </h3>
            <p className="max-w-xl text-sm text-emerald-50/80">
              Meterline pairs a 20% committed-capacity discount with automatic smart routing across providers so you don&apos;t have to re-architect every quarter.
            </p>
          </div>
          {!isPublicShare && (
            <a
              href="#save-report"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-[#062118] transition hover:bg-emerald-400"
            >
              Book a Meterline call
            </a>
          )}
        </div>
      )}

      {/* Lever Breakdown Chart */}
      <LeverChart
        leverTotals={report.leverTotals}
        currentMonthlyCost={report.currentMonthlyCost}
      />

      {/* Per-line Breakdown */}
      <section aria-labelledby="line-breakdown-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            id="line-breakdown-heading"
            className="text-lg font-semibold tracking-tight text-[#0e1c17]"
          >
            Workload breakdown
          </h3>
          <span className="text-xs text-[#475b53]">
            Prices checked 2026-12-22 · Deterministic engine
          </span>
        </div>

        {report.lines.map((line) => (
          <LineBreakdownCard key={line.lineId} line={line} />
        ))}
      </section>

      {/* Transparent Lever Order Methodology */}
      <details className="rounded-2xl border border-[#dce4e0] bg-white p-5 text-sm text-[#475b53]">
        <summary className="cursor-pointer font-semibold text-[#0e1c17]">
          How levers are ordered (no double-counting)
        </summary>
        <p className="mt-3 leading-relaxed">{report.leverOrderExplanation}</p>
      </details>

      {shareSlot}
    </div>
  );
}
