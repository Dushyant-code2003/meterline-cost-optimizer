import { Resend } from "resend";
import type { WorkloadOptimizationReport } from "@/lib/cost-engine";
import { formatUsd } from "@/lib/format";
import type { LeadType } from "@/lib/db/reports";

export interface SendReportEmailResult {
  sent: boolean;
  reason?: "unconfigured" | "provider_error";
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Sends a transactional email via Resend containing the permanent public report link.
 * Fails softly if RESEND_API_KEY is unset or sending fails, so the report URL is still returned.
 */
export async function sendReportEmail(params: {
  to: string;
  shareUrl: string;
  report: WorkloadOptimizationReport;
  leadType: LeadType;
}): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "unconfigured" };
  }

  const from =
    process.env.RESEND_FROM_EMAIL || "TokenTrim <onboarding@resend.dev>";
  const resend = new Resend(apiKey);

  const annualSavings = formatUsd(params.report.publicAnnualSavings);
  const currentMonthly = formatUsd(params.report.currentMonthlyCost);
  const optimizedMonthly = formatUsd(params.report.publicOptimizedMonthlyCost);

  const subject =
    params.leadType === "price_drop_alert"
      ? "You're subscribed to LLM price-drop alerts — TokenTrim"
      : `Your LLM savings report: ${annualSavings}/yr identified`;

  const intro =
    params.leadType === "price_drop_alert"
      ? "Your stack is already well-optimized (under $50/mo in public list-price savings). We saved your snapshot and will notify you when providers lower prices for your models."
      : params.leadType === "meterline_call"
        ? `Your workload shows ${annualSavings}/yr in public list-price savings (plus an optional 20% Meterline committed-capacity discount). Our team will follow up about your call request.`
        : `Here is your saved TokenTrim cost breakdown. Feel free to share the public link — your email and company name are stripped from it.`;

  const safeUrl = escapeHtml(params.shareUrl);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0e1c17; max-width: 560px; margin: 0 auto; padding: 24px;">
      <p style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #047857; text-transform: uppercase; margin: 0 0 8px;">TokenTrim by Meterline</p>
      <h1 style="font-size: 24px; margin: 0 0 12px;">${escapeHtml(subject)}</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #475b53; margin: 0 0 20px;">${escapeHtml(intro)}</p>
      <div style="background: #f4f8f6; border: 1px solid #dce4e0; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
        <p style="margin: 0 0 6px; font-size: 13px;"><strong>Current monthly spend:</strong> ${escapeHtml(currentMonthly)}/mo</p>
        <p style="margin: 0 0 6px; font-size: 13px;"><strong>Optimised monthly spend:</strong> ${escapeHtml(optimizedMonthly)}/mo</p>
        <p style="margin: 0; font-size: 14px; color: #047857;"><strong>Annual public savings:</strong> ${escapeHtml(annualSavings)}/yr</p>
      </div>
      <a href="${safeUrl}" style="display: inline-block; background: #047857; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 10px;">
        View shareable report
      </a>
      <p style="margin-top: 20px; font-size: 12px; color: #6f827a;">Direct link: <a href="${safeUrl}" style="color: #047857;">${safeUrl}</a></p>
    </div>
  `;

  const text = `${subject}\n\n${intro}\n\nCurrent monthly: ${currentMonthly}/mo\nOptimised monthly: ${optimizedMonthly}/mo\nAnnual public savings: ${annualSavings}/yr\n\nView report: ${params.shareUrl}`;

  try {
    const { error } = await resend.emails.send({
      from,
      to: params.to,
      subject,
      html,
      text,
    });
    if (error) {
      return { sent: false, reason: "provider_error" };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}
