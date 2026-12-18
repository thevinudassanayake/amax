# Insights: a signal count on every card, and demand with an 8-quarter chart on the bench cards

**Change:** 207-insights-signals-and-demand · **Created:** 2026-12-06 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

Two requirements are still partly done and can be finished with data amax already holds. The "From ..." line under a card shows its sources, confidence and date, but not how many signals it rests on; only the briefing header says "from N signals". And the real "Bench in ..." cards show no demand trend and no 8-quarter chart; only the three typed sample cards do. amax keeps the date every opportunity was created, so the bench cards can show demand from the company's own pipeline, labelled internal.

Not in this change, because amax holds no data for it: Margin potential, Skills gap with the need, skipped reviews, and anything from the internet. Approval: the product owner asked on 6 Dec 2026 to finish the partly-done items.

## Mock Delta

What changes on screen, and where to see it: [`207-insights-signals-and-demand`](../../mock/index.html#207-insights-signals-and-demand)

Every "From ..." line gets "; 3 signals" before the confidence. A "Bench in ..." card shows a small 8-quarter line chart and, in its foot, "New deals up 25% on a year ago" next to its open deals, with "Internal" among its sources.

## Acceptance Criteria

1. **AC-1** Every "From ..." line shows how many signals the card rests on (the number of sources it links), as "N signals", before its confidence.
2. **AC-2** A "Bench in ..." card carries an 8-quarter chart of how many opportunities were created each quarter, ending with the current quarter, and says how the latest four quarters compare with the four before ("New deals up 25% on a year ago", "down", or "steady"). Its sources include the presales board, labelled internal.

## Tasks

- [x] `T1` — Every "From ..." line shows how many signals the card rests on (AC-1)
  Files: modules/insights/ui/parts.tsx, modules/insights/tests/signal-count.test.ts
- [x] `T2` — Bench cards carry an 8-quarter chart and the year-on-year demand from the presales board (AC-2)
  Files: modules/presales/server/created.ts, modules/presales/contracts.ts, modules/insights/server/match.ts, modules/insights/tests/bench-demand.test.ts
  Depends: T1

## Verify

**Verdict:** PASS

- AC-1: pass — `signal-count.test.ts`: a line with three sources says "3 signals" before "high confidence"; one source says "1 signal". The e2e line for the first briefing point now reads "...; 3 signals; high confidence; Oct 12" (Playwright not run here).
- AC-2: pass — `bench-demand.test.ts` (Postgres): a bench card has 8 quarterly numbers that add up to the opportunities created in those quarters, a foot like "New deals down 75% on a year ago", and the source "the presales board (internal)". On the dev database the card reads [7, 7, 1, 5, 0, 1, 4, 0] and "3 open deals · New deals down 75% on a year ago".
- Commands: Insights suite with Postgres up (23 files, 44 tests) exit 0; presales suite (7 files, 50 tests, run one file at a time because seven databases at once timed out) exit 0; `tsc --noEmit` insights and presales exit 0; `pnpm lint` exit 0 (graph check ok); `specclaw-preset-check .` exit 1 on 4,568 findings that were already there (4,568 before and after); `specclaw-screenshot` not run, Playwright cannot sign in here.
- Quality: not re-run; no duplicates in the files this change touched in the 206 scan, lizard not_run.
- Screenshots: mock at `.specclaw/mock/index.html#207-insights-signals-and-demand`; the live page at `/insights` was compared by eye: Thevinu (9 Dec 2026). Playwright cannot sign in here, so no automatic screenshot. The Insights suite was re-run on 9 Dec at the tip of change 208, which contains this change: 29 files, 51 tests, exit 0; `pnpm lint` exit 0.
- Size waiver: this branch sits on PR #139 (changes 116 to 204) and changes 205 and 206; this change itself adds about 40 production lines.
- Review: not run (costs tokens; asked first).
