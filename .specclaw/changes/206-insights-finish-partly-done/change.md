# Insights: finish the partly-done requirements (window, trend, Commercial risk, briefing order, tab captions)

**Change:** 206-insights-finish-partly-done · **Created:** 2026-12-06 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

The strict check after change 205 left ten requirements partly done. Six of them can be finished with data the page already has. Opportunities from your skills looks the same on Next 90 days and 12 months. The Commercial and People rows have no trend (only Delivery does). Commercial rows show how much is invoiced, not a risk, so they have no High, Medium or Low word and are not sorted by risk. The briefing's order is only asked of the writer, not checked. The three tabs do not say what each one adds. The other four (the risk number from UAT and reviews, and the chart, Margin potential and Skills gap on the cards) need data amax does not hold yet and stay out of this change.

Approval: the product owner said "start" on 6 Dec 2026, after approving the plan for these items on 5 Dec.

## Mock Delta

What changes on screen, and where to see it: [`206-insights-finish-partly-done`](../../mock/index.html#206-insights-finish-partly-done)

Under the Projects at risk title, one line says what the open tab adds. Commercial and People rows show a trend (↓ worse, steady, ↑ better) under the project name, like Delivery. Commercial rows show a risk percentage, "behind on invoicing", with High, Medium or Low, sorted highest first; the "72% invoiced" sentence and the bar stay. On Next 90 days the Opportunities cards are the bench for the next three months; on 12 months they also include the later months.

## Acceptance Criteria

1. **AC-1** Opportunities from your skills follows the switch. On Next 90 days it lists the bench cards for the next three months. On 12 months it lists those and the bench cards for months four to twelve, each stored for 12 months.
2. **AC-2** Commercial and People rows show a trend (worse, steady or better) worked out from the previous run's percentage, with the same five-point rule as Delivery.
3. **AC-3** Each Commercial row shows a risk percentage, how far invoicing is behind the calendar (share of the time to go-live already used, minus the share invoiced, from 0 to 95), with High, Medium or Low at 60 and 30, and rows sorted highest risk first. The invoiced sentence and bar stay. A project with no sprint start or go-live date keeps its row and shows no risk percentage.
4. **AC-4** The briefing writer rates each point's impact and urgency from 1 to 3. Points are saved in order of impact plus urgency, highest first, then by the newest as-of day among their sources, and the stored rank follows that order, not the order the writer gave.
5. **AC-5** Under the Projects at risk title one line says what the open tab adds: Delivery, whether the date will hold; Commercial, whether invoicing keeps up with the calendar; People, whether leave or low hours put the plan at risk.

## Tasks

- [x] `T1` — Each Projects at risk tab says what it adds (AC-5)
  Files: modules/insights/ui/Risks.tsx, modules/insights/tests/risk-caption.test.ts
- [x] `T2` — Commercial rows show a risk percentage with High, Medium or Low, highest first (AC-3)
  Files: modules/insights/server/risk-commercial.ts, modules/insights/server/risk-rows.ts, modules/insights/server/risk.ts, modules/insights/ui/RiskCommercial.tsx, modules/insights/tests/commercial-risk.test.ts
  Depends: T1
- [x] `T3` — Commercial and People rows show a trend from the previous run (AC-2)
  Files: modules/insights/server/risk-commercial.ts, modules/insights/server/risk-people.ts, modules/insights/server/risk-rows.ts, modules/insights/ui/RiskCommercial.tsx, modules/insights/ui/RiskPeople.tsx, modules/insights/tests/risk-trend.test.ts
  Depends: T2
- [x] `T4` — Opportunities follow the 90 days / 12 months switch (AC-1)
  Files: modules/insights/server/match.ts, modules/insights/tests/opportunity-window.test.ts
- [x] `T5` — Briefing points saved in order of impact and urgency (AC-4)
  Files: modules/insights/server/agents.ts, modules/insights/tests/briefing-order.test.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `opportunity-window.test.ts` (Postgres): after the skills match, Next 90 days lists only the bench cards for the next three months and 12 months adds the later months, stored for 12 months. On the dev database the match now stores 2 cards for 90 days and 3 more for 12 months. The old count in `agents.test.ts` moved from 1 match to 4.
- AC-2: pass — `risk-trend.test.ts`: 40 to 60 is worse, 60 to 40 is better, 50 to 52 is steady, no earlier run is steady; Commercial and People rows show "↓ worse" and "↑ better". On the dev database every Commercial and People row now carries a trend.
- AC-3: pass — `commercial-risk.test.ts`: 94% of the time used and 20% invoiced is 74% behind, High; rows come out High before Low before the row with no dates; the "20% invoiced. 80% still to invoice." sentence stays.
- AC-4: pass — `briefing-order.test.ts`: impact plus urgency first, then the newest source day; an unrated point counts as 2 and 2.
- AC-5: pass — `risk-caption.test.ts`: each tab shows its one-line caption.
- Commands: Insights suite with Postgres up (`vitest run --config ../../vitest.config.ts --dir .`, 21 files, 42 tests) exit 0; `pnpm lint` exit 0 (36 tasks, graph check ok); `tsc --noEmit` (insights) exit 0; `specclaw-preset-check .` exit 1 on 4,568 findings that were already there (4,572 before, 4,568 after, none added); `specclaw-quality-scan .` ran jscpd, lizard not run, 0 duplicated lines in the files this change touched; `specclaw-screenshot` not run, Playwright cannot sign in here.
- Quality: 939 → 939 duplicated lines across the repo, none in this change's files; lizard not_run.
- Screenshots: mock at `.specclaw/mock/index.html#206-insights-finish-partly-done`; compared by eye: Thevinu, 6 Dec 2026, live page at `/insights`. The owner saw no visible difference and accepted it: the changes are small (a caption line, a trend word under the name, a risk percentage on Commercial, more bench cards on 12 months).
- Size waiver: this branch sits on top of PR #139 (changes 116 to 204) and change 205, so the count against main is large; this change itself adds about 90 production lines and removes about 40.
- Review: not run (costs tokens; asked first).
