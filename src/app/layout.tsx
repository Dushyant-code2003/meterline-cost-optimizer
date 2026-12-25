import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://meterline-cost-optimizer-phi.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "TokenTrim — Free LLM Cost Optimizer by Meterline",
    template: "%s | TokenTrim",
  },
  description:
    "See what you spend on LLM APIs today, which cheaper models match your quality bar, and how much caching, batching, and routing save — no login required.",
  openGraph: {
    title: "TokenTrim — Cut your LLM bill without guessing",
    description:
      "Describe your workload in plain English and get a defensible, benchmark-backed LLM cost breakdown in seconds.",
    type: "website",
    siteName: "TokenTrim by Meterline",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim — Cut your LLM bill without guessing",
    description:
      "Free, deterministic LLM API cost optimizer across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Llama.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f6f8f7] text-[#0e1c17]">
        {children}
      </body>
    </html>
  );
}
