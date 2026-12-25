import { ImageResponse } from "next/og";

export const alt = "TokenTrim — Free LLM Cost Optimizer by Meterline";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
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
            <span style={{ fontSize: "28px", fontWeight: 700 }}>TokenTrim</span>
            <span style={{ fontSize: "16px", color: "#a7f3d0" }}>
              by Meterline · Free LLM Cost Optimizer
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <span
            style={{
              fontSize: "76px",
              fontWeight: 800,
              lineHeight: 1.05,
              maxWidth: "960px",
            }}
          >
            Cut your LLM bill without guessing.
          </span>
          <span style={{ fontSize: "26px", color: "#a7f3d0", maxWidth: "900px" }}>
            Compare 18 models across 6 providers with deterministic math for downgrades, caching, batching, and routing.
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid #1f3b31",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#94a3b8",
          }}
        >
          <span>No login required</span>
          <span style={{ color: "#6ee7b7", fontWeight: 600 }}>
            OpenAI · Anthropic · Gemini · Mistral · DeepSeek · Llama
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
