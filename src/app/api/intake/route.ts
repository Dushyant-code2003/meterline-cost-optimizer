import { NextResponse } from "next/server";
import { z } from "zod";
import { callGroqIntake } from "@/lib/intake/groq";
import { parseIntakeOutput } from "@/lib/intake/parser";
import {
  dailyLlmBudgetGuard,
  ESTIMATED_MAX_CALL_COST_USD,
  getClientIp,
  intakeRateLimiter,
  validateIntakeTextLength,
} from "@/lib/security/guards";

const requestBodySchema = z.object({
  description: z.string(),
});

export async function POST(request: Request) {
  if (process.env.INTAKE_AI_ENABLED === "false") {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "ai_disabled",
        message:
          "Plain-English AI intake is currently turned off. Please fill in the manual form below.",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "invalid_input",
        message: "Invalid request body. Please use the manual form below.",
      },
      { status: 400 },
    );
  }

  const bodyResult = requestBodySchema.safeParse(body);
  if (!bodyResult.success) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "invalid_input",
        message: "Please provide a text description of your workload.",
      },
      { status: 400 },
    );
  }

  const lengthCheck = validateIntakeTextLength(bodyResult.data.description);
  if (!lengthCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "invalid_input",
        message: lengthCheck.message,
      },
      { status: 400 },
    );
  }

  const ip = getClientIp(request.headers);
  const rateLimit = intakeRateLimiter.check(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "rate_limited",
        message: `Too many requests from your IP. Please wait ${rateLimit.retryAfterSeconds}s or use the manual form below.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "ai_unconfigured",
        message:
          "AI intake is unavailable right now. You can still use the full manual form below with instant results.",
      },
      { status: 503 },
    );
  }

  // Reserve worst-case cost BEFORE calling Groq so concurrent traffic cannot breach $5/day.
  const reservation = dailyLlmBudgetGuard.reserve(ESTIMATED_MAX_CALL_COST_USD);
  if (!reservation.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "daily_cap_reached",
        message:
          "Daily AI parsing budget ($5/day safety cap) has been reached for today. It resets at 00:00 UTC — please use the manual form below to get your instant cost breakdown.",
      },
      { status: 429 },
    );
  }

  const llmResult = await callGroqIntake(lengthCheck.trimmed, apiKey);
  dailyLlmBudgetGuard.reconcile(
    reservation.reservationId,
    llmResult.estimatedCostUsd,
  );

  if (!llmResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: llmResult.errorCode,
        message: llmResult.message,
      },
      { status: llmResult.errorCode === "timeout" ? 504 : 502 },
    );
  }

  const parsed = parseIntakeOutput(llmResult.rawContent);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: parsed.errorCode,
        message: parsed.message,
      },
      { status: 422 },
    );
  }

  return NextResponse.json({
    ok: true,
    lines: parsed.data.lines,
    notes: parsed.data.notes,
  });
}
