# Insights: a signal count on every card, and demand with an 8-quarter chart on the bench cards

**Change:** 207-insights-signals-and-demand · **Created:** 2026-12-06 · **Review:** change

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

- [ ] `T1` — Every "From ..." line shows how many signals the card rests on (AC-1)
  Files: modules/insights/ui/parts.tsx, modules/insights/tests/signal-count.test.ts
- [ ] `T2` — Bench cards carry an 8-quarter chart and the year-on-year demand from the presales board (AC-2)
  Files: modules/presales/server/created.ts, modules/presales/contracts.ts, modules/insights/server/match.ts, modules/insights/tests/bench-demand.test.ts
  Depends: T1

## Verify
