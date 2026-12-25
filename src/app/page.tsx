import { ShieldCheck, Sparkles } from "lucide-react";
import { WorkloadCalculator } from "@/components/WorkloadCalculator";

const FAQS = [
  {
    q: "Is my data stored?",
    a: "No login is required and your workload stays in your browser's localStorage while you explore. Data is only sent to our database when you explicitly save/email a report — and email plus company name are stripped from the public share URL.",
  },
  {
    q: "How accurate is this?",
    a: "Every token price, cache read/write rate, and batch discount traces to official provider pricing pages checked on 2026-12-22 (see PRICING_SOURCES.md). Real bills can still differ with reasoning-token variance, cold cache TTL misses, or long-context surcharges, which we flag honestly.",
  },
  {
    q: "Do you use an LLM to calculate costs?",
    a: "No. The optional plain-English box uses Groq strictly to extract structured workload fields for your review. Every dollar figure, downgrade choice, routing split, caching estimate, and batch calculation is 100% deterministic TypeScript.",
  },
  {
    q: "How do you avoid double-counting savings?",
    a: "Full Downgrade and Smart Routing compete side by side from your current model — only the single better qualifying option is selected. Caching runs on the winning model mix (never the replaced model), batch is disjoint on non-stacking providers, and Meterline's flat 20% discount is shown separately.",
  },
  {
    q: "What if I'm already using a cheap, well-optimized setup?",
    a: "If public list-price savings are under $50/month, we say so honestly instead of inflating numbers with Meterline's 20% discount. You can sign up to get notified when providers cut prices for your stack.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[#dce4e0] bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0e1c17] font-mono text-sm font-bold text-emerald-300">
              TT
            </span>
            <div>
              <span className="text-sm font-bold tracking-tight text-[#0e1c17]">
                TokenTrim
              </span>
              <span className="ml-1.5 text-xs text-[#475b53]">by Meterline</span>
            </div>
          </div>
          <a
            href="#calculator"
            className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
          >
            Calculate savings
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="mb-10 max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Free · No login · 18 models across 6 providers
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0e1c17] sm:text-5xl">
            Cut your LLM bill without guessing.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#475b53] sm:text-lg">
            Compare cheaper models, prompt caching, batch pricing, and smart routing across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Llama.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#475b53]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Deterministic math — zero AI guesswork
            </span>
            <span>Email only after you see results</span>
          </div>
        </section>

        {/* Interactive Calculator */}
        <div id="calculator">
          <WorkloadCalculator />
        </div>

        {/* Social proof (explicitly labeled mocked) */}
        <section className="mt-14 rounded-2xl border border-dashed border-[#cfd9d4] bg-white/80 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0e1c17]">
              Example team snapshots
            </h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 border border-amber-200">
              Mocked examples for preview
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
            <blockquote className="rounded-xl bg-[#f6f8f7] p-4">
              <p className="text-[#1d2f28]">
                &ldquo;Moving ticket tagging off a frontier model paid for our observability stack twice over.&rdquo;
              </p>
              <footer className="mt-2 text-xs text-[#475b53]">
                — Sample B2B SaaS Team (mocked)
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-[#f6f8f7] p-4">
              <p className="text-[#1d2f28]">
                &ldquo;The non-double-counted lever chart was the first savings estimate our CFO didn&apos;t throw back.&rdquo;
              </p>
              <footer className="mt-2 text-xs text-[#475b53]">
                — Sample Seed-Stage CTO (mocked)
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-[#f6f8f7] p-4">
              <p className="text-[#1d2f28]">
                &ldquo;We expected a fake upsell; seeing our lean Llama setup honestly flagged as already optimal earned our trust.&rdquo;
              </p>
              <footer className="mt-2 text-xs text-[#475b53]">
                — Sample DevTools Lead (mocked)
              </footer>
            </blockquote>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-14" aria-labelledby="faq-heading">
          <h2
            id="faq-heading"
            className="mb-5 text-xl font-semibold tracking-tight text-[#0e1c17]"
          >
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#dce4e0] rounded-2xl border border-[#dce4e0] bg-white">
            {FAQS.map((item) => (
              <details key={item.q} className="group p-5">
                <summary className="cursor-pointer list-none font-semibold text-[#0e1c17] flex items-center justify-between gap-3">
                  {item.q}
                  <span className="text-emerald-700 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-[#475b53]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-14 border-t border-[#dce4e0] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-[#475b53] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <strong>TokenTrim</strong> — built for Meterline (fictional company created for the Credex intern assignment).
          </p>
          <p>Prices verified 2026-12-22 · No login required</p>
        </div>
      </footer>
    </div>
  );
}
