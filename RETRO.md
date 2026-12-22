# Retrospective Notes (Draft — Updated Daily)

*(Raw notes captured as we build; final polished 150–400 word answers written on Days 5–6.)*

## Real Decisions Reversed So Far
- **Day 1 → Day 2 (Routing vs. Downgrade order):** Originally planned to apply smart routing *after* downgrading. Realized that contradicts the brief ("easy requests go to a small model and the rest stay on the current one") and risks stacking two model-substitution levers. Reversed to compare Full Downgrade and Smart Routing side by side from the current model, picking the single better eligible option and showing the loser as `"compared, not selected"`.
- **Day 1 → Day 2 (Meterline 20% discount vs. `$50` threshold):** Caught that a flat 20% discount would make anyone spending `>$250/mo` post-optimization appear to "save `>$50`," breaking honesty on lean stacks. Fixed by basing both `$50` and `$1,000` thresholds strictly on **public list-price savings only**.
- **Day 1 → Day 2 (Resend domain verification):** Moved email setup forward from Day 5 to Day 2 after catching that Resend's sandbox only sends to the account owner until a custom domain passes DNS verification.

## Hardest Bug Notes
- *(Day 1 — GitHub CI red X on `tsc --noEmit`)* Local `npm run typecheck` passed, `eslint` passed, and Vercel deployed green — yet GitHub Actions failed on `Run TypeScript type-check`. Root cause: Next.js 16's generated `src/app/layout.tsx` uses the global `LayoutProps<"/">` type, which lives inside the gitignored `.next/types/` directory. On a fresh CI runner, `.next/` doesn't exist yet. Fixed by updating `"typecheck"` in `package.json` to `next typegen && tsc --noEmit` and verified locally after deleting `.next/`.
- *(Day 1 — Scaffolding quirk)* `create-next-app` rejected the capitalized `Credex` folder name and `_scaffold_tmp` leading underscore; worked around cleanly using `meterline-tmp`. Also migrated `vitest.config.ts` → `vitest.config.mts` with `import.meta.dirname` to eliminate Vite CJS/ESM deprecation warnings.
- *(More to log Days 2–5 as real bugs occur.)*

## AI Coding Tool Notes
- Used Antigravity (Gemini Helium) for scaffolding, live pricing searches, planning reviews, and writing boilerplate types/tests.
- Manually caught and pushed back on: (1) DeepSeek's 2-model lineup needing explicit explanation, (2) routing-after-downgrade vs. side-by-side comparison, (3) Meterline's 20% discount distorting the `<$50` honesty rule, and (4) moving Vercel deploy and Resend domain verification earlier.
- Never trusted AI-summarized pricing blindly — flagged official links for manual browser spot-checks.
