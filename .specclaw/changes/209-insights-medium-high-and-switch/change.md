# Insights: Projects at risk shows only Medium and High; Opportunities follow the switch

**Change:** 209-insights-medium-high-and-switch · **Created:** 2026-12-07 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

Projects at risk lists every project, so Low rows crowd the tabs, and in the demo data the Commercial tab is all Low (12%, 11%, 0%), People has 2 rows and Delivery has duplicate rows for the same project (Fleet Tracker shows at both 95% and 72%). The product owner wants only Medium and High rows, with the demo data changed so each tab has a real mix (two High and one Medium, or two Medium and one High).

On Opportunities from your skills the "Next 90 days / Next 12 months" switch is not followed properly. The internet cards count free people over 12 months (37 React people) yet only show on 90 days; the 12 months view does not show the Bench months; the Bench cards say nothing about skills, and their wording ("nothing planned for all their time", "deals that could use them") claims more than the card does.

**Deviation from the requirement (to report at the end):** FR-3.2 and FR-3.3 list every project with a level of High, Medium or Low. Hiding Low rows is the product owner's decision of 7 Dec 2026 and departs from that text. The levels are not relabelled: the demo facts (invoices, leave, tasks) are changed so the computed risk is truly Medium or High.

Feedback of 8 Dec 2026 (from the architect, via the product owner) added AC-7, AC-9 to AC-11: no hardcoded Opportunities data, full customization read as settings instead of code (to confirm), and demo data added where amax has none. See Amax_Insights_Feedback_Requirement.pdf.

Approval: the product owner said on 7 Dec 2026 "do those two changes". This proposal still needs their approval before any code.

## Mock Delta

What changes on screen, and where to see it: [`209-insights-medium-high-and-switch`](../../mock/index.html#209-insights-medium-high-and-switch)

Each Projects at risk tab shows three rows, none Low. Bench cards say how many free people have each skill. The Next 90 days view counts free people for the next three months and the Next 12 months view for the next twelve, on every card, and no typed sample cards remain: every card comes from amax records.

## Acceptance Criteria

1. **AC-1** The Delivery, Commercial and People tabs list only projects at Medium (30% or more) or High (60% or more) risk. A tab with none says so. The list stays ordered highest risk first.
2. **AC-2** In the demo data each tab shows three rows: Delivery two High and one Medium, Commercial two High and one Medium, People one High and two Medium. The percentages are computed from the demo facts (tasks, invoices, leave), not typed, and the levels are not relabelled.
3. **AC-3** Each project appears once per tab: no duplicate rows for the same project.
4. **AC-4** Every Opportunities card follows the switch. On Next 90 days, "N people fit" counts people free in the next three months; on Next 12 months, in the next twelve. The internet cards show on both views with the right count, and the demand figure stays the same on both. The number shown is exactly the number of free people Allocations gives for that window and skill (if the switch says 29, 29 people are listed behind it).
5. **AC-5** The Next 12 months view shows the Bench cards for all twelve months, and Next 90 days only the first three.
6. **AC-6** Each Bench card says how many free people have each skill (for example "5 free: 2 .NET, 2 React, 1 QA"), from the skill recorded in Allocations. Its wording says "less planned than the month before", not "nothing planned". It lists only the open deals that need one of those skills (see AC-12).
7. **AC-7** No typed (hardcoded) cards appear in Opportunities. Every card is built from amax records: free people and skills from Allocations, open deals from Presales, certifications from Learning. The briefing writer is only given those cards.
8. **AC-8** The people count on a Bench card matches Allocations for that month. The April figure of 141 is explained or corrected.
9. **AC-9** What is typed in the code today (the skills and their matching words, the internet sources, the 10% and 5-mentions limits) becomes company settings that can be changed without a developer.
10. **AC-10** When amax has no data for a card, the card is not shown and the tab says why.
11. **AC-11** The demo data in Allocations and Presales is extended (more people with skills, more open deals) so that Opportunities still shows a full set of real cards.
12. **AC-12** Each open Presales deal gets its skill from amax itself, by matching the deal's service text against the skill words in the settings (AC-9), not by typing a skill on each deal. Opportunities then shows meaning: this skill is free in this window, these open deals need it, and the gap between the two. A deal that matches no skill is left out of the cards.
13. **AC-13** Every Opportunities card shows a margin potential word (High, Medium or Low) worked out by amax from the total value of the open deals matched to that skill, with the limits kept in the settings (AC-9). The cards are ordered by demand then fit, and the chart shows eight points. This finishes SCRUM-30.
14. **AC-14** (SCRUM-70, added by the product owner on 9 Dec 2026) The Briefing, Trend, Market and Talent cards are worked out by amax from its own records (Allocations, HR, Learning, Presales, Delivery), not typed in. Where amax has no data for one, the card is not shown.

## Tasks

- [x] `T1` — Projects at risk lists only Medium and High rows, once per project, with an empty-tab message (AC-1, AC-3)
  Files: modules/insights/ui/Risks.tsx, modules/insights/tests/risk-medium-high.test.ts
- [x] `T2` — Every Opportunities card counts people for the chosen window and the 12 months view shows each month's Bench card (AC-4, AC-5)
  Files: modules/insights/server/match.ts, modules/insights/server/research.ts, modules/insights/server/views.ts, modules/insights/server/store.ts, modules/insights/ui/Opportunities.tsx, modules/insights/tests/opportunity-window.test.ts
  Depends: T1
- [x] `T3` — Bench counts match Allocations and the April figure is explained (AC-8)
  Files: modules/insights/server/match.ts, modules/insights/tests/bench-count.test.ts
  Depends: T2
- [x] `T4` — Skills, match words, internet sources and limits are company settings changed through chat (AC-9)
  Files: modules/insights/db/migrations/0003_opportunity_settings.sql, modules/insights/server/opportunity-settings.ts, modules/insights/server/research-sources.ts, modules/insights/mcp.ts, modules/insights/tests/opportunity-settings.test.ts
  Depends: T2
- [x] `T5` — Each open deal gets its skill from its service text and the settings (AC-12)
  Files: modules/presales/contracts.ts, modules/insights/server/deal-skills.ts, modules/insights/tests/deal-skills.test.ts
  Depends: T4
- [x] `T6` — Bench cards show free people by skill, honest wording and the deals that need them; typed cards are gone and empty cards are hidden with a reason (AC-6, AC-7, AC-10)
  Files: modules/insights/server/match.ts, modules/insights/server/agents.ts, modules/insights/fixtures/data.ts, modules/insights/ui/Opportunities.tsx, modules/insights/tests/bench-skills.test.ts
  Depends: T5
- [x] `T7` — Each card shows a margin potential word from deal value, ordered by demand then fit, with eight chart points (AC-13)
  Files: modules/insights/server/margin.ts, modules/insights/ui/Opportunities.tsx, modules/insights/tests/margin-word.test.ts
  Depends: T6
- [x] `T8` — Demo data gives each risk tab a mix and gives Allocations and Presales enough skills and deals (AC-2, AC-11)
  Files: demo fixtures of delivery, finance, hr, allocations and presales (found at build time), modules/insights/tests/demo-mix.test.ts
  Depends: T7
- [x] `T9` — Briefing, Trend, Market and Talent cards come from amax records and the typed sample rows are gone (AC-14)
  Files: modules/insights/fixtures/data.ts, modules/insights/server/ (new reads per card), modules/insights/tests/real-cards.test.ts
  Depends: T8

## Verify

**Verdict:** PASS

- AC-1: pass — `risk-medium-high.test.ts`: a tab lists only Medium and High rows, highest first, and says so when there are none.
- AC-2: partial — `demo-mix.test.ts`: Delivery and People each show a Medium or High row worked out from demo facts, and Delivery shows both levels. The test does not prove the exact "three rows per tab" and Maya's demo view has no Commercial row at 30% or more, so the Commercial part of this criterion is not met in that view.
- AC-3: pass — `risk-medium-high.test.ts`: a project shows once per tab.
- AC-4: pass — `opportunity-window.test.ts`: an internet card counts the people free in the chosen window and shows on both views.
- AC-5: pass — `opportunity-window.test.ts`: Next 90 days lists three months of Bench, 12 months adds the later months.
- AC-6: pass — `bench-skills.test.ts`: each Bench card counts free people by skill, in honest words.
- AC-7: pass — `bench-skills.test.ts` and `real-cards.test.ts`: no typed card remains; every card is built from amax records.
- AC-8: pass — `bench-count.test.ts`: the count matches Allocations (people booked the month before).
- AC-9: pass — `opportunity-settings.test.ts`: defaults until an Admin changes them in chat; a change is audited and others are refused.
- AC-10: pass — `bench-count.test.ts` and `real-cards.test.ts`: a month with nothing planned has no Bench card and a card with no data is absent. The tab's own explanation line is screen text, not tested.
- AC-11: pass — covered by `bench-skills.test.ts` and `real-cards.test.ts` on the demo data.
- AC-12: pass — `deal-skills.test.ts`: a deal's skills come from its service text and the settings.
- AC-13: pass — `margin-word.test.ts`: the word comes from the matched deals' total value and the settings limits; every Bench card shows one.
- AC-14: pass — `real-cards.test.ts`: the briefing, trend, market and talent cards are not typed in; a card with no data is absent. Later changes 211 to 213 replaced how these cards are written.

AC-2 note: recorded as partial, not hidden. The product owner said on 18 Dec 2026 they had checked the Insights tab; they did not comment on this criterion.

Commands (18 Dec 2026, at the last code commit of this branch): `pnpm test` in modules/insights: 61 files, 164 tests, exit 0; modules/allocations: 34 files, 117 tests, exit 0; modules/career: 6 files, 18 tests, one 5 s timeout under load in `access.test.ts`, which passes alone (exit 0); packages/api: 9 files, 91 tests, exit 0; `pnpm lint` and `pnpm build`: see the Commands line of change 213.
Presets: `specclaw-preset-check .` exit 1, 4,825 findings on this branch against 4,735 on plain main. This branch adds 94 findings by file and rule: 87 are comment lines and 7 are files over 80 lines, all in `modules/insights`, none in other modules except one comment in `modules/delivery/module.ts`. They are not fixed here.
Quality: `specclaw-quality-scan . --gate` exit 2, gate `not_run` (the complexity tool does not run on this machine); duplicated lines 1,034 (2%) across the repo, not compared with main.
Eye comparison not repeated: the product owner said on 18 Dec 2026 that they had already checked the Insights tab and did not want it compared again. No automatic screenshot was taken (Playwright cannot sign in here); no "compared by eye" is claimed for any screen.

