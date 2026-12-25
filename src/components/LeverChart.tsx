import type { LeverTotals } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/format";

interface LeverBarItem {
  key: string;
  label: string;
  amount: number;
  barClass: string;
  description: string;
  separate?: boolean;
}

export function LeverChart({
  leverTotals,
  currentMonthlyCost,
}: {
  leverTotals: LeverTotals;
  currentMonthlyCost: number;
}) {
  const publicItems: LeverBarItem[] = [
    {
      key: "downgrade",
      label: "Model downgrade",
      amount: leverTotals.downgrade,
      barClass: "bg-emerald-700",
      description: "Cheaper model meeting your quality tier",
    },
    {
      key: "routing",
      label: "Smart routing",
      amount: leverTotals.routing,
      barClass: "bg-teal-600",
      description: "Easy slice sent to a small model",
    },
    {
      key: "caching",
      label: "Prompt caching",
      amount: leverTotals.caching,
      barClass: "bg-sky-700",
      description: "Repeated prefix read discount",
    },
    {
      key: "batch",
      label: "Batch / off-peak",
      amount: leverTotals.batch,
      barClass: "bg-indigo-600",
      description: "24h-deferrable workload discount",
    },
  ];

  const maxAmount = Math.max(
    1,
    ...publicItems.map((i) => i.amount),
    leverTotals.meterlineCommitted,
  );

  const renderRow = (item: LeverBarItem) => {
    const widthPct = item.amount > 0 ? Math.max(3, (item.amount / maxAmount) * 100) : 0;
    const shareOfBill =
      currentMonthlyCost > 0
        ? Math.round((item.amount / currentMonthlyCost) * 100)
        : 0;

    return (
      <div key={item.key} className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <div>
            <span className="font-semibold text-[#0e1c17]">{item.label}</span>
            <span className="ml-2 hidden text-xs text-[#475b53] sm:inline">
              {item.description}
            </span>
          </div>
          <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
            <span className="font-mono font-semibold text-[#0e1c17]">
              {formatUsd(item.amount)}/mo
            </span>
            <span className="w-10 text-right text-xs text-[#475b53]">
              {item.amount > 0 ? `-${shareOfBill}%` : "0%"}
            </span>
          </div>
        </div>
        <div
          className="h-3 w-full overflow-hidden rounded-full bg-[#e8efec]"
          role="progressbar"
          aria-valuenow={Math.round(item.amount)}
          aria-valuemin={0}
          aria-valuemax={Math.round(maxAmount)}
          aria-label={`${item.label} saves ${formatUsd(item.amount)} per month`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
            style={{ width: `${widthPct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-[#dce4e0] bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3
            id="lever-chart-heading"
            className="text-base font-semibold tracking-tight text-[#0e1c17]"
          >
            Monthly savings by optimization lever
          </h3>
          <p className="mt-0.5 text-xs text-[#475b53]">
            Non-double-counted public list-price levers sum strictly to your total savings.
          </p>
        </div>
      </div>

      <div className="space-y-4">{publicItems.map(renderRow)}</div>

      <div className="mt-5 border-t border-dashed border-[#cfd9d4] pt-4">
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#475b53]">
          Optional committed-use overlay (excluded from $50 / $1,000 rules)
        </p>
        {renderRow({
          key: "meterline",
          label: "Meterline committed capacity",
          amount: leverTotals.meterlineCommitted,
          barClass: "bg-slate-800",
          description: "Flat 20% off post-optimised list price",
          separate: true,
        })}
      </div>
    </section>
  );
}
