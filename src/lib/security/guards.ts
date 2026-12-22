/**
 * Shared abuse-protection guards for public API routes (/api/intake and /api/reports).
 *
 * Production note: In-memory stores keep local dev and single-instance deployments
 * zero-config. On multi-region serverless traffic, swap RateLimiter/BudgetGuard
 * storage to atomic Neon Postgres or Upstash Redis counters (documented in ARCHITECTURE.md).
 */

export const MAX_INTAKE_INPUT_CHARS = 1_500;
export const MAX_DAILY_LLM_SPEND_USD = 5.0;

/**
 * Conservative worst-case cost reserved BEFORE calling Groq so concurrent requests
 * can never burst past MAX_DAILY_LLM_SPEND_USD.
 * Even 2,500 input + 1,200 output tokens on Llama 3.3 70B ($0.59/$0.79 per 1M)
 * is ~$0.0024 — reserving $0.005 leaves >2x headroom.
 */
export const ESTIMATED_MAX_CALL_COST_USD = 0.005;

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export const INTAKE_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 10,
  windowMs: 10 * 60 * 1000, // 10 requests per 10 minutes per IP
};

export const REPORTS_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 10 * 60 * 1000, // 5 requests per 10 minutes per IP
};

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly config: RateLimitConfig,
    private readonly nowFn: () => number = () => Date.now(),
  ) {}

  check(key: string): RateLimitResult {
    const now = this.nowFn();
    const cutoff = now - this.config.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.config.maxRequests) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + this.config.windowMs - now) / 1000),
      );
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    recent.push(now);
    this.hits.set(key, recent);

    // Lightweight eviction so long-lived processes don't leak stale IP keys.
    if (this.hits.size > 5_000) {
      for (const [k, timestamps] of this.hits) {
        if (timestamps.every((ts) => ts <= cutoff)) {
          this.hits.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: this.config.maxRequests - recent.length,
      retryAfterSeconds: 0,
    };
  }
}

export interface DailyBudgetStatus {
  dayKey: string;
  reservedUsd: number;
  settledUsd: number;
  limitUsd: number;
  remainingUsd: number;
}

/**
 * Atomic single-process daily spend cap tracker using UTC calendar days.
 * Reserves worst-case cost upfront, then reconciles actual cost (or releases
 * unused reservation on error/timeout).
 */
export class DailySpendBudgetGuard {
  private dayKey: string;
  private committedUsd = 0;

  constructor(
    private readonly limitUsd: number = MAX_DAILY_LLM_SPEND_USD,
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.dayKey = this.utcDayKey(this.nowFn());
  }

  private utcDayKey(timestampMs: number): string {
    return new Date(timestampMs).toISOString().slice(0, 10);
  }

  private rollDayIfNeeded(): void {
    const today = this.utcDayKey(this.nowFn());
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.committedUsd = 0;
    }
  }

  reserve(amountUsd: number): { allowed: boolean; reservationId: number; status: DailyBudgetStatus } {
    this.rollDayIfNeeded();
    if (this.committedUsd + amountUsd > this.limitUsd) {
      return {
        allowed: false,
        reservationId: 0,
        status: this.getStatus(),
      };
    }

    this.committedUsd += amountUsd;
    return {
      allowed: true,
      reservationId: amountUsd,
      status: this.getStatus(),
    };
  }

  /**
   * Adjusts committed spend from the upfront reservation to actual observed cost.
   * Never drops total committed spend below 0.
   */
  reconcile(reservedUsd: number, actualUsd: number): DailyBudgetStatus {
    this.rollDayIfNeeded();
    const clampedActual = Math.max(0, Math.min(actualUsd, reservedUsd));
    this.committedUsd = Math.max(0, this.committedUsd - reservedUsd + clampedActual);
    return this.getStatus();
  }

  getStatus(): DailyBudgetStatus {
    this.rollDayIfNeeded();
    return {
      dayKey: this.dayKey,
      reservedUsd: Number(this.committedUsd.toFixed(6)),
      settledUsd: Number(this.committedUsd.toFixed(6)),
      limitUsd: this.limitUsd,
      remainingUsd: Number(Math.max(0, this.limitUsd - this.committedUsd).toFixed(6)),
    };
  }
}

export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function validateIntakeTextLength(text: string): {
  ok: boolean;
  trimmed: string;
  message?: string;
} {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      trimmed,
      message: "Describe your LLM workload first, or fill in the manual form below.",
    };
  }
  if (trimmed.length > MAX_INTAKE_INPUT_CHARS) {
    return {
      ok: false,
      trimmed,
      message: `Please keep your description under ${MAX_INTAKE_INPUT_CHARS} characters (currently ${trimmed.length}).`,
    };
  }
  return { ok: true, trimmed };
}

export const intakeRateLimiter = new SlidingWindowRateLimiter(INTAKE_RATE_LIMIT);
export const reportsRateLimiter = new SlidingWindowRateLimiter(REPORTS_RATE_LIMIT);
export const dailyLlmBudgetGuard = new DailySpendBudgetGuard(MAX_DAILY_LLM_SPEND_USD);
