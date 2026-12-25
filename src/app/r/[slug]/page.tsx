import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { ResultsView } from "@/components/ResultsView";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { getPublicReportBySlug } from "@/lib/db/reports";
import { formatUsd } from "@/lib/format";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  if (!record) {
    return {
      title: "Report not found",
      description: "This TokenTrim LLM cost report could not be found.",
    };
  }

  const savingsAnnual = formatUsd(record.publicAnnualSavingsUsd);
  const currentMonthly = formatUsd(record.currentMonthlyUsd);
  const optimizedMonthly = formatUsd(record.publicOptimizedMonthlyUsd);

  const title =
    record.publicMonthlySavingsUsd < 50
      ? "Already well-optimized LLM stack — TokenTrim Report"
      : `${savingsAnnual}/yr in LLM savings identified — TokenTrim`;

  const description =
    record.publicMonthlySavingsUsd < 50
      ? `Current spend ${currentMonthly}/mo across ${record.lines.length} workload line(s). Already lean under published list prices.`
      : `Current spend ${currentMonthly}/mo → optimised ${optimizedMonthly}/mo (${savingsAnnual}/yr saved) across ${record.lines.length} workload line(s). Email & company name stripped.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `/r/${record.slug}`,
      siteName: "TokenTrim by Meterline",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function SharedReportContent({ params }: Props) {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  if (!record) {
    notFound();
  }

  // Re-run deterministic engine on the stored public workload lines so the full breakdown matches.
  const report = calculateWorkloadReport(record.lines);
  const createdDate = new Date(record.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <>
      <div className="mb-8 space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#cfd9d4] bg-white px-3 py-1 text-xs font-medium text-[#475b53]">
          <Lock className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          Shared public snapshot · Email &amp; company stripped · {createdDate}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0e1c17] sm:text-4xl">
          LLM cost optimization report
        </h1>
        <p className="text-sm text-[#475b53]">
          Generated deterministically by TokenTrim using official pricing verified 2026-12-22.
        </p>
      </div>

      <ResultsView
        report={report}
        isPublicShare
        shareSlot={
          <section className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-[#0e1c17] p-7 text-white sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight">
                Wonder what you&apos;re overpaying on LLM APIs?
              </h2>
              <p className="text-sm text-emerald-100/80">
                Run your own workload in 60 seconds — free, no login required, shareable link included.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-[#062118] transition hover:bg-emerald-400"
            >
              Check my LLM bill
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        }
      />
    </>
  );
}

export default function SharedReportPage({ params }: Props) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[#dce4e0] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0e1c17] font-mono text-sm font-bold text-emerald-300">
              TT
            </span>
            <div>
              <span className="text-sm font-bold tracking-tight text-[#0e1c17]">
                TokenTrim
              </span>
              <span className="ml-1.5 text-xs text-[#475b53]">by Meterline</span>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
          >
            Analyze your own stack
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="h-8 w-64 animate-pulse rounded-lg bg-[#e2e8e5]" />
              <div className="h-40 w-full animate-pulse rounded-3xl bg-[#e2e8e5]" />
              <div className="h-64 w-full animate-pulse rounded-2xl bg-[#e2e8e5]" />
            </div>
          }
        >
          <SharedReportContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
