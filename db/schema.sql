-- TokenTrim (by Meterline) — Neon Postgres Schema
-- Public report snapshots are strictly separated from private lead PII.

CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(32) UNIQUE NOT NULL,
  workload_lines JSONB NOT NULL,
  current_monthly_usd NUMERIC(12, 2) NOT NULL,
  public_optimized_monthly_usd NUMERIC(12, 2) NOT NULL,
  public_monthly_savings_usd NUMERIC(12, 2) NOT NULL,
  public_annual_savings_usd NUMERIC(12, 2) NOT NULL,
  meterline_monthly_savings_usd NUMERIC(12, 2) NOT NULL,
  savings_tier VARCHAR(32) NOT NULL CHECK (savings_tier IN ('already_optimized', 'standard', 'high_savings')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  company_name VARCHAR(160),
  role VARCHAR(160),
  monthly_spend_band VARCHAR(80),
  lead_type VARCHAR(32) NOT NULL CHECK (lead_type IN ('save_report', 'price_drop_alert', 'meterline_call')),
  ip_hash VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_slug ON reports(slug);
CREATE INDEX IF NOT EXISTS idx_leads_report_id ON leads(report_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);
