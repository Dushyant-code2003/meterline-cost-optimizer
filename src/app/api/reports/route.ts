import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { saveReportWithLead } from "@/lib/db/reports";
import { sendReportEmail } from "@/lib/email/resend";
import { workloadLineSchema } from "@/lib/schemas/workload";
import { getClientIp, reportsRateLimiter } from "@/lib/security/guards";

const saveReportRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  companyName: z.string().trim().max(160).optional(),
  role: z.string().trim().max(160).optional(),
  monthlySpendBand: z.string().trim().max(80).optional(),
  leadType: z
    .enum(["save_report", "price_drop_alert", "meterline_call"])
    .default("save_report"),
  lines: z.array(workloadLineSchema).min(1).max(20),
});

function resolveBaseUrl(request: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const rateLimit = reportsRateLimiter.check(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "rate_limited",
        message: `Too many report submissions from your IP. Please wait ${rateLimit.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, errorCode: "invalid_json", message: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const parsed = saveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      {
        ok: false,
        errorCode: "validation_error",
        message: first?.message || "Please check your email and workload fields.",
      },
      { status: 400 },
    );
  }

  // Always recalculate deterministically on the server — never trust client math.
  const report = calculateWorkloadReport(parsed.data.lines);

  const saved = await saveReportWithLead({
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    monthlySpendBand: parsed.data.monthlySpendBand,
    leadType: parsed.data.leadType,
    ip,
    lines: parsed.data.lines,
    report,
  });

  if (!saved.ok) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: saved.reason,
        message:
          saved.reason === "unconfigured"
            ? "Report storage is not configured on this environment yet (set DATABASE_URL)."
            : "Could not save your report right now. Please try again shortly.",
      },
      { status: 503 },
    );
  }

  const baseUrl = resolveBaseUrl(request);
  const shareUrl = `${baseUrl}/r/${saved.slug}`;

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    shareUrl,
    report,
    leadType: parsed.data.leadType,
  });

  return NextResponse.json({
    ok: true,
    slug: saved.slug,
    shareUrl,
    emailSent: emailResult.sent,
    message: emailResult.sent
      ? "Report saved! We emailed you a copy along with your shareable link below."
      : "Report saved! Your shareable link is ready below (email delivery is pending domain/API configuration).",
  });
}
