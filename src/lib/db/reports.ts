import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { WorkloadOptimizationReport } from "@/lib/cost-engine";
import { workloadInputSchema } from "@/lib/schemas/workload";
import type { WorkloadLineInput } from "@/types/workload";

export type LeadType = "save_report" | "price_drop_alert" | "meterline_call";

export interface PublicReportRecord {
  slug: string;
  lines: WorkloadLineInput[];
  currentMonthlyUsd: number;
  publicOptimizedMonthlyUsd: number;
  publicMonthlySavingsUsd: number;
  publicAnnualSavingsUsd: number;
  meterlineMonthlySavingsUsd: number;
  savingsTier: WorkloadOptimizationReport["tier"];
  createdAt: string;
}

export interface SaveReportParams {
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  leadType: LeadType;
  ip: string;
  lines: WorkloadLineInput[];
  report: WorkloadOptimizationReport;
}

export function generateReportSlug(): string {
  return crypto.randomBytes(6).toString("base64url");
}

function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/**
 * Explicitly projects ONLY public non-PII fields from a DB row.
 * Guarantees email, company name, role, spend band, and IP hash never leak.
 */
export function sanitizePublicReportRow(
  row: Record<string, unknown>,
): PublicReportRecord | null {
  const rawLines = row.workload_lines;
  const parsedLines = workloadInputSchema.safeParse({ lines: rawLines });
  if (!parsedLines.success) return null;

  return {
    slug: String(row.slug),
    lines: parsedLines.data.lines,
    currentMonthlyUsd: Number(row.current_monthly_usd),
    publicOptimizedMonthlyUsd: Number(row.public_optimized_monthly_usd),
    publicMonthlySavingsUsd: Number(row.public_monthly_savings_usd),
    publicAnnualSavingsUsd: Number(row.public_annual_savings_usd),
    meterlineMonthlySavingsUsd: Number(row.meterline_monthly_savings_usd),
    savingsTier: row.savings_tier as WorkloadOptimizationReport["tier"],
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

let schemaEnsured = false;

async function getSql() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return null;
  }
  const sql = neon(databaseUrl);

  // Lazy bootstrap so fresh Neon databases work immediately without manual migrations.
  if (!schemaEnsured) {
    await sql`
      CREATE TABLE IF NOT EXISTS reports (
        id BIGSERIAL PRIMARY KEY,
        slug VARCHAR(32) UNIQUE NOT NULL,
        workload_lines JSONB NOT NULL,
        current_monthly_usd NUMERIC(12, 2) NOT NULL,
        public_optimized_monthly_usd NUMERIC(12, 2) NOT NULL,
        public_monthly_savings_usd NUMERIC(12, 2) NOT NULL,
        public_annual_savings_usd NUMERIC(12, 2) NOT NULL,
        meterline_monthly_savings_usd NUMERIC(12, 2) NOT NULL,
        savings_tier VARCHAR(32) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS leads (
        id BIGSERIAL PRIMARY KEY,
        report_id BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
        email VARCHAR(255) NOT NULL,
        company_name VARCHAR(160),
        role VARCHAR(160),
        monthly_spend_band VARCHAR(80),
        lead_type VARCHAR(32) NOT NULL,
        ip_hash VARCHAR(64),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    schemaEnsured = true;
  }

  return sql;
}

export async function saveReportWithLead(
  params: SaveReportParams,
): Promise<{ ok: true; slug: string } | { ok: false; reason: "unconfigured" | "db_error" }> {
  const sql = await getSql();
  if (!sql) {
    return { ok: false, reason: "unconfigured" };
  }

  const slug = generateReportSlug();
  const { report } = params;

  try {
    const insertedReports = await sql`
      INSERT INTO reports (
        slug,
        workload_lines,
        current_monthly_usd,
        public_optimized_monthly_usd,
        public_monthly_savings_usd,
        public_annual_savings_usd,
        meterline_monthly_savings_usd,
        savings_tier
      )
      VALUES (
        ${slug},
        ${JSON.stringify(params.lines)}::jsonb,
        ${Number(report.currentMonthlyCost.toFixed(2))},
        ${Number(report.publicOptimizedMonthlyCost.toFixed(2))},
        ${Number(report.publicMonthlySavings.toFixed(2))},
        ${Number(report.publicAnnualSavings.toFixed(2))},
        ${Number(report.meterlineAdditionalMonthlySavings.toFixed(2))},
        ${report.tier}
      )
      RETURNING id
    `;

    const reportId = insertedReports[0]?.id;
    if (!reportId) {
      return { ok: false, reason: "db_error" };
    }

    await sql`
      INSERT INTO leads (
        report_id,
        email,
        company_name,
        role,
        monthly_spend_band,
        lead_type,
        ip_hash
      )
      VALUES (
        ${reportId},
        ${params.email.toLowerCase()},
        ${params.companyName ?? null},
        ${params.role ?? null},
        ${params.monthlySpendBand ?? null},
        ${params.leadType},
        ${hashIp(params.ip)}
      )
    `;

    return { ok: true, slug };
  } catch {
    return { ok: false, reason: "db_error" };
  }
}

export async function getPublicReportBySlug(
  slug: string,
): Promise<PublicReportRecord | null> {
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(slug)) {
    return null;
  }

  const sql = await getSql();
  if (!sql) return null;

  try {
    // Explicitly select ONLY public columns — never JOIN leads!
    const rows = await sql`
      SELECT
        slug,
        workload_lines,
        current_monthly_usd,
        public_optimized_monthly_usd,
        public_monthly_savings_usd,
        public_annual_savings_usd,
        meterline_monthly_savings_usd,
        savings_tier,
        created_at
      FROM reports
      WHERE slug = ${slug}
      LIMIT 1
    `;
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) return null;
    return sanitizePublicReportRow(row);
  } catch {
    return null;
  }
}
