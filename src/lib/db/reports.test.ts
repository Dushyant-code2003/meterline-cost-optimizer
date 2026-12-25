import { describe, expect, it } from "vitest";
import { sanitizePublicReportRow } from "@/lib/db/reports";

describe("public report sanitization", () => {
  it("strips all private PII fields before exposing a report publicly", () => {
    const row = {
      id: 42,
      slug: "abc123XY",
      email: "founder@secret.io",
      company_name: "Stealth Corp",
      role: "CTO",
      monthly_spend_band: "$10,000 – $50,000/mo",
      ip_hash: "deadbeef1234",
      workload_lines: [
        {
          id: "line-1",
          label: "Support bot",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 40_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.5,
          batchableShare: 0,
        },
      ],
      current_monthly_usd: "1280.00",
      public_optimized_monthly_usd: "100.00",
      public_monthly_savings_usd: "1180.00",
      public_annual_savings_usd: "14160.00",
      meterline_monthly_savings_usd: "20.00",
      savings_tier: "high_savings",
      created_at: new Date("2026-12-25T10:00:00Z"),
    };

    const publicReport = sanitizePublicReportRow(row);
    expect(publicReport).not.toBeNull();
    if (!publicReport) return;

    const keys = Object.keys(publicReport);
    expect(keys).not.toContain("email");
    expect(keys).not.toContain("company_name");
    expect(keys).not.toContain("companyName");
    expect(keys).not.toContain("role");
    expect(keys).not.toContain("ip_hash");
    expect(publicReport.slug).toBe("abc123XY");
    expect(publicReport.publicAnnualSavingsUsd).toBe(14160);
  });
});
