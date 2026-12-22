import { describe, expect, it } from "vitest";
import {
  DailySpendBudgetGuard,
  MAX_INTAKE_INPUT_CHARS,
  SlidingWindowRateLimiter,
  validateIntakeTextLength,
} from "@/lib/security/guards";

describe("abuse-protection guards", () => {
  it("rate limits repeated requests per IP and resets after the window", () => {
    let now = 1_000_000;
    const limiter = new SlidingWindowRateLimiter(
      { maxRequests: 2, windowMs: 60_000 },
      () => now,
    );

    expect(limiter.check("1.2.3.4").allowed).toBe(true);
    expect(limiter.check("1.2.3.4").allowed).toBe(true);

    const blocked = limiter.check("1.2.3.4");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP is unaffected.
    expect(limiter.check("5.6.7.8").allowed).toBe(true);

    // Window expires -> allowed again.
    now += 61_000;
    expect(limiter.check("1.2.3.4").allowed).toBe(true);
  });

  it("enforces maximum input length and rejects blank descriptions", () => {
    expect(validateIntakeTextLength("   ").ok).toBe(false);
    expect(validateIntakeTextLength("a".repeat(MAX_INTAKE_INPUT_CHARS)).ok).toBe(true);
    expect(validateIntakeTextLength("a".repeat(MAX_INTAKE_INPUT_CHARS + 1)).ok).toBe(false);
  });

  it("enforces a hard daily LLM spend cap and reconciles actual spend", () => {
    let now = Date.UTC(2026, 11, 22, 12, 0, 0);
    const guard = new DailySpendBudgetGuard(0.01, () => now);

    const first = guard.reserve(0.005);
    expect(first.allowed).toBe(true);
    // Actual cost was only $0.001, freeing $0.004 back into the budget.
    guard.reconcile(first.reservationId, 0.001);
    expect(guard.getStatus().remainingUsd).toBeCloseTo(0.009, 6);

    const second = guard.reserve(0.005);
    expect(second.allowed).toBe(true);
    // Suppose second call errored before billing -> reconcile actual 0.
    guard.reconcile(second.reservationId, 0);
    expect(guard.getStatus().remainingUsd).toBeCloseTo(0.009, 6);

    // Exhaust cap with two $0.0045 calls.
    expect(guard.reserve(0.0045).allowed).toBe(true);
    expect(guard.reserve(0.0045).allowed).toBe(true);
    expect(guard.reserve(0.001).allowed).toBe(false);

    // Resets cleanly at next UTC calendar day.
    now = Date.UTC(2026, 11, 23, 0, 1, 0);
    expect(guard.reserve(0.005).allowed).toBe(true);
  });
});
