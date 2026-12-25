import { ImageResponse } from "next/og";
import { getPublicReportBySlug } from "@/lib/db/reports";
import { formatUsd } from "@/lib/format";

export const alt = "TokenTrim LLM Cost Optimization Report";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  const isOptimal = record ? record.publicMonthlySavingsUsd < 50 : false;
  const annualSavings = record ? formatUsd(record.publicAnnualSavingsUsd) : "$0";
  const currentMonthly = record ? formatUsd(record.currentMonthlyUsd) : "$0";
  const optimizedMonthly = record
    ? formatUsd(record.publicOptimizedMonthlyUsd)
    : "$0";
  const lineCount = record?.lines.length ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0e1c17",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "12px",
                backgroundColor: "#10b981",
                color: "#062118",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "24px",
              }}
            >
              TT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 700 }}>TokenTrim</span>
              <span style={{ fontSize: "16px", color: "#a7f3d0" }}>
                by Meterline · LLM Cost Report
              </span>
            </div>
          </div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid #34d399",
              color: "#a7f3d0",
              fontSize: "16px",
              fontWeight: 600,
            }}
          >
            {lineCount > 0
              ? `${lineCount} workload ${lineCount === 1 ? "line" : "lines"} · No PII`
              : "Shared Report"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span
            style={{
              fontSize: "22px",
              fontWeight: 600,
              color: "#6ee7b7",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {isOptimal
              ? "Honest audit · Already lean"
              : "Annual public list-price savings identified"}
          </span>
          <span
            style={{
              fontSize: isOptimal ? "68px" : "104px",
              fontWeight: 800,
              lineHeight: 1,
              color: "#ffffff",
            }}
          >
            {isOptimal ? "Already Optimized" : `${annualSavings}/yr`}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #1f3b31",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", gap: "48px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                Current monthly
              </span>
              <span style={{ fontSize: "34px", fontWeight: 700 }}>
                {currentMonthly}/mo
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                Optimised monthly
              </span>
              <span
                style={{ fontSize: "34px", fontWeight: 700, color: "#6ee7b7" }}
              >
                {optimizedMonthly}/mo
              </span>
            </div>
          </div>

          <span style={{ fontSize: "18px", color: "#a7f3d0", fontWeight: 600 }}>
            Check your own LLM bill →
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
