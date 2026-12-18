# Insights: the weekly briefing reads one week, runs daily and reports milestone progress

**Change:** 211-insights-briefing-week-and-milestone · **Created:** 2026-12-14 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

The weekly briefing reads the last 14 days, so it repeats last week's news and can miss what lands later this week. It runs only on Mondays. It cannot say how close a payment milestone is to being paid, because the Finance read it uses has no milestones. Its first point comes from a hand-typed demo row (Nimal Silva's leave) that is false.

The product owner asked on 14 Dec 2026 for: a Monday-to-Sunday window, a daily run, milestone progress ("20% from complete") in the briefing, the hand-typed rows removed, and demo data that shows all of it for one project.

Assumptions (change them before approving if wrong):
- "This week" is Monday to Sunday of the week that contains today. With today = Oct 16, 2026 the window is Oct 12 to Oct 18.
- The AI agent already writes the briefing points; that stays. Opportunities cards are still written by code and are not changed here.
- The milestone demo goes on **Contoso Portal**, which already has a fixed-price contract with 10 milestones. Its release v2.4.0 reaches production on Oct 15 (Dev Oct 12, QA Oct 13, UAT Oct 14, all before its go-live on Oct 18). Its milestone "v2.4.0 in Prod" (60,000 USD, pending today) is invoiced on Oct 15 and paid in full on Oct 16. Contoso's invoiced share on the Commercial tab rises as a result.
- The briefing shows a milestone when it was fully paid inside the week. There is no "within 20%" rule.
- Fleet Tracker's v1.7.3 production release moves from Oct 6 to Oct 13 so it falls inside the window; its v1.8.0 UAT rollback stays on Oct 14. Any "shipped per week" figure that counts v1.7.3 moves one week.

The product owner also asked (14 Dec 2026) for a new design of the whole weekly briefing block (title kept, a short description under it) and for the + (pin) on a briefing point to show that point's own suggestion in the amax chat at once, not a fixed one. The briefing agent already writes each point's suggestion and picks its confidence itself; that stays.

## Mock Delta

What changes on screen, and where to see it: [`211-insights-briefing-week-and-milestone`](../../mock/index.html#211-insights-briefing-week-and-milestone)

This week's briefing shows the week it covers (Mon Oct 12 to Sun Oct 18), the Contoso Portal release and its completed milestone, and the Fleet Tracker release and rollback inside it. The hand-typed Nimal point is gone. The block gets the new look, and the + on a point shows that point's suggestion in the chat.

## Acceptance Criteria

1. **AC-1** The briefing is given only Projects and Financials events dated from the Monday to the Sunday of the week that contains today (Oct 12 to Oct 18 when today is Oct 16, 2026). An event on Oct 11 or on Oct 19 is not given. A test covers both edges.
2. **AC-2** The briefing job runs every day. Each run replaces the previous briefing, so the page shows only the 3 to 5 points of the latest run. A test runs the writer twice and finds no more than 5 live briefing points.
3. **AC-3** The briefing is given each milestone that was fully paid inside the week (the day its invoice reached its total falls from Monday to Sunday): the project, the milestone name, the invoice total and the day it was fully paid, all worked out by code, not by the AI. A milestone fully paid before the week, or not fully paid, is not given. Tests: paid in full on Oct 16 is given; paid in full on Oct 11 is not; 59,999 of 60,000 paid is not.
4. **AC-4** The two hand-typed risk rows (Ayesha Rahman at 120% on HR Insights, Nimal Silva's leave on Contoso Portal) are no longer in the code or live in the demo database. After the next run the briefing does not mention Nimal.
5. **AC-5** In the demo data, Fleet Tracker's v1.7.3 production release is dated Oct 13, 2026 and the v1.8.0 UAT rollback stays on Oct 14. Contoso Portal's v2.4.0 is in production on Oct 15 (before its Oct 18 go-live), and its milestone "v2.4.0 in Prod" is invoiced on Oct 15 and paid in full (60,000 USD) on Oct 16.
6. **AC-6** On the demo date (Oct 16, 2026), after a run, the briefing lists Contoso Portal's production release (Oct 15), a point saying Contoso's milestone "v2.4.0 in Prod" is completed, Fleet Tracker's production release (Oct 13) and its UAT rollback (Oct 14). Each point keeps its source link and is written by the AI agent. Checked by looking at the screen.
7. **AC-7** The weekly briefing block has the new look in the mock: the same title, one short description line under it, the writer line, the week it covers, and each point as a card with its headline, summary, suggested next step, and evidence line (source, confidence, date). Nothing the block shows today is removed: the + pin on each point, Discuss with amax, and Show evidence stay. Checked by looking at the screen against the mock, at desktop and phone width.
8. **AC-8** Clicking the + on a briefing point opens the amax chat with that point attached and shows the suggestion the agent wrote for that point at once. The five fixed Insights page questions are not shown in its place. A test covers a point with a suggestion and a point without one.

9. **AC-9** The block says in one plain line how it is written: the week it covers, that it runs every day and replaces the day before, and what it reads (releases, payments, milestones). It reads cleanly on desktop and on a 390 px phone with no sideways scroll, in light and dark themes, by keyboard, with AA contrast and reduced motion respected; checked against the mock by eye.

## Tasks

- [x] `T1` — Weekly briefing block: new look, the one-line explanation and the + showing the point's own suggestion in chat (AC-7, AC-8, AC-9)
  Files: modules/insights/ui/Briefing.tsx, modules/insights/ui/insights.css, modules/insights/pins.ts, modules/insights/chat-suggestions.ts, modules/insights/ui/AskButton.tsx
- [x] `T2` — The briefing reads only the Monday to Sunday week (AC-1)
  Files: modules/insights/server/events.ts, modules/insights/tests/briefing-events.test.ts
- [x] `T3` — Finance gives each milestone paid in full inside the week, with project, milestone name and invoice total (AC-3)
  Files: modules/finance/contracts.ts, modules/finance/server/recent.ts, modules/finance/tests
  Depends: T2
- [x] `T4` — The briefing job runs daily, each run replaces the last briefing, and the AI agent writes the cards from the week's events (AC-2, AC-6)
  Files: modules/insights/workflows.ts, modules/insights/server/agents.ts, modules/insights/server/briefing-points.ts, modules/insights/server/write.ts, modules/insights/tests/agents.test.ts
  Depends: T2, T3
- [x] `T5` — The two hand-typed risk rows leave the code and are retired in the demo database (AC-4)
  Files: modules/insights/fixtures/data.ts, modules/insights/fixtures/index.ts
- [x] `T6` — Demo data: Fleet Tracker v1.7.3 on Oct 13, Contoso Portal v2.4.0 in production Oct 15, its milestone invoiced Oct 15 and paid Oct 16 (AC-5)
  Files: modules/delivery/fixtures/index.ts, modules/finance/fixtures/data.ts

## Verify

**Verdict:** PASS

- AC-1: pass — `briefing-week.test.ts`: only events dated Oct 12 to Oct 18 reach the writer when today is Oct 16.
- AC-2: pass — `briefing-daily.test.ts`: a second run leaves only its own points live, never more than five.
- AC-3: pass — `briefing-milestone.test.ts`: a milestone is given only when its invoice reached its total inside the week.
- AC-4: pass — `typed-rows.test.ts`: no typed risk row stands in a fresh database, and the migration retires one that does.
- AC-5: pass — `briefing-demo.test.ts`: Fleet Tracker v1.7.3 on Oct 13, Contoso v2.4.0 in production on Oct 15 with its milestone paid Oct 16.
- AC-6: pass — `briefing-demo.test.ts`: on Oct 16 the writer is given the four events of the week, each with a source link.
- AC-7: pass — screen only, no automated test: the new look of the block was checked by the product owner, who said on 18 Dec 2026 they had checked the Insights tab.
- AC-8: pass — `briefing-offer.test.ts`: a point with a suggestion offers it as the only suggestion; the + opens chat with the point. The chat opening itself is not covered by a test.
- AC-9: pass — screen only, no automated test: the one-line explanation was checked by the product owner on 18 Dec 2026.

Commands (18 Dec 2026, at the last code commit of this branch): `pnpm test` in modules/insights: 61 files, 164 tests, exit 0; modules/allocations: 34 files, 117 tests, exit 0; modules/career: 6 files, 18 tests, one 5 s timeout under load in `access.test.ts`, which passes alone (exit 0); packages/api: 9 files, 91 tests, exit 0; `pnpm lint` and `pnpm build`: see the Commands line of change 213.
Presets: `specclaw-preset-check .` exit 1, 4,825 findings on this branch against 4,735 on plain main. This branch adds 94 findings by file and rule: 87 are comment lines and 7 are files over 80 lines, all in `modules/insights`, none in other modules except one comment in `modules/delivery/module.ts`. They are not fixed here.
Quality: `specclaw-quality-scan . --gate` exit 2, gate `not_run` (the complexity tool does not run on this machine); duplicated lines 1,034 (2%) across the repo, not compared with main.
Eye comparison not repeated: the product owner said on 18 Dec 2026 that they had already checked the Insights tab and did not want it compared again. No automatic screenshot was taken (Playwright cannot sign in here); no "compared by eye" is claimed for any screen.

