"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Mail, PhoneCall, BellRing } from "lucide-react";
import type { WorkloadOptimizationReport } from "@/lib/cost-engine";
import { formatUsd, SPEND_BANDS } from "@/lib/format";
import type { WorkloadLineInput } from "@/types/workload";

type LeadType = "save_report" | "price_drop_alert" | "meterline_call";

export function LeadCaptureCard({
  lines,
  report,
}: {
  lines: WorkloadLineInput[];
  report: WorkloadOptimizationReport;
}) {
  const defaultLeadType: LeadType = report.showPriceDropSignup
    ? "price_drop_alert"
    : report.showMeterlineCallCta
      ? "meterline_call"
      : "save_report";

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [wantCall, setWantCall] = useState(report.showMeterlineCallCta);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    shareUrl: string;
    slug: string;
    emailSent: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const heading = report.showPriceDropSignup
    ? "Tell me when prices drop for my stack"
    : report.showMeterlineCallCta
      ? "Save this report & request a Meterline savings call"
      : "Save & share this report";

  const subtitle = report.showPriceDropSignup
    ? "We'll save your private snapshot and email you when OpenAI, Anthropic, Google, Mistral, DeepSeek, or Llama drop prices for the models you use."
    : "Get a permanent public link (email and company name are stripped from the shared page) plus a copy in your inbox.";

  const buttonLabel = submitting
    ? "Saving report..."
    : report.showPriceDropSignup
      ? "Alert me on price drops"
      : report.showMeterlineCallCta && wantCall
        ? "Save report & request call"
        : "Email me this report";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    const leadType: LeadType = report.showPriceDropSignup
      ? "price_drop_alert"
      : wantCall && report.showMeterlineCallCta
        ? "meterline_call"
        : defaultLeadType;

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: spendBand || undefined,
          leadType,
          lines,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        slug?: string;
        shareUrl?: string;
        emailSent?: boolean;
        message?: string;
      };

      if (!response.ok || !payload.ok || !payload.shareUrl || !payload.slug) {
        setErrorMessage(
          payload.message || "Could not save your report right now. Please try again.",
        );
        return;
      }

      setSavedResult({
        slug: payload.slug,
        shareUrl: payload.shareUrl,
        emailSent: Boolean(payload.emailSent),
        message: payload.message || "Report saved.",
      });
    } catch {
      setErrorMessage("Network error while saving your report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!savedResult) return;
    try {
      await navigator.clipboard.writeText(savedResult.shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="save-report"
      aria-labelledby="lead-capture-heading"
      className="rounded-3xl border border-[#dce4e0] bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-xl bg-[#e6f5ef] p-2.5 text-emerald-800">
          {report.showPriceDropSignup ? (
            <BellRing className="h-5 w-5" aria-hidden="true" />
          ) : report.showMeterlineCallCta ? (
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Mail className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div>
          <h3
            id="lead-capture-heading"
            className="text-lg font-semibold tracking-tight text-[#0e1c17]"
          >
            {heading}
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#475b53]">{subtitle}</p>
        </div>
      </div>

      {savedResult ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-emerald-950">
              {savedResult.message}
            </p>
            <p className="text-xs text-emerald-900">
              Your email and company name are stripped from the public share page. Only models, volumes, and savings are visible.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              aria-label="Shareable report URL"
              value={savedResult.shareUrl}
              className="w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 font-mono text-xs text-[#0e1c17]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0e1c17] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy link
                </>
              )}
            </button>
            <a
              href={`/r/${savedResult.slug}`}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              Open
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="mb-1.5 block text-xs font-semibold text-[#0e1c17]"
              >
                Work email <span className="text-emerald-700">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3.5 py-2.5 text-sm text-[#0e1c17] placeholder:text-[#6f827a] focus:border-emerald-700 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="mb-1.5 block text-xs font-semibold text-[#0e1c17]"
              >
                Company name <span className="font-normal text-[#475b53]">(optional)</span>
              </label>
              <input
                id="lead-company"
                type="text"
                autoComplete="organization"
                placeholder="Acme Inc."
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3.5 py-2.5 text-sm text-[#0e1c17] placeholder:text-[#6f827a] focus:border-emerald-700 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="mb-1.5 block text-xs font-semibold text-[#0e1c17]"
              >
                Role <span className="font-normal text-[#475b53]">(optional)</span>
              </label>
              <input
                id="lead-role"
                type="text"
                autoComplete="organization-title"
                placeholder="Founder, CTO, Staff Engineer..."
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3.5 py-2.5 text-sm text-[#0e1c17] placeholder:text-[#6f827a] focus:border-emerald-700 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="lead-spend"
                className="mb-1.5 block text-xs font-semibold text-[#0e1c17]"
              >
                Monthly LLM spend <span className="font-normal text-[#475b53]">(optional)</span>
              </label>
              <select
                id="lead-spend"
                value={spendBand}
                onChange={(e) => setSpendBand(e.target.value)}
                className="w-full rounded-xl border border-[#cfd9d4] bg-[#fbfdfc] px-3.5 py-2.5 text-sm text-[#0e1c17] focus:border-emerald-700 focus:bg-white"
              >
                <option value="">Prefer not to say</option>
                {SPEND_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {report.showMeterlineCallCta && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-[#0e1c17]">
              <input
                type="checkbox"
                checked={wantCall}
                onChange={(e) => setWantCall(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-emerald-600 text-emerald-700"
              />
              <span>
                <strong>Yes, offer me a 15-min call with Meterline</strong> to explore locking in 20% committed capacity and smart routing on my{" "}
                {formatUsd(report.currentMonthlyCost)}/mo bill.
              </span>
            </label>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#475b53]">
              No spam. Private fields are never shown on the public share link.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {buttonLabel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
