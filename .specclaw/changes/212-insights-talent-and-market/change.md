# Insights: Talent growth and Market position show real numbers, each one explained

**Change:** 212-insights-talent-and-market · **Created:** 2026-12-14 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

On Insights, "Promoted this year" says "No promotion data yet", and Market position shows "–" for Win rate, Share of voice and Review rating. The cards read saved copies (`talent:promotions`, `market:win-rate`, `market:position`) that no job writes. The demo database has none. The Market position block also tells nothing about how the pipeline figure is made: it shows one sentence, "Open pipeline $596,000 across 3 deals ($280,000 weighted)", with no stages, no chances and no sum.

The product owner asked on 14 Dec 2026 that every one of these show real numbers (demo data added where amax has none), that the weekly briefing job write them, and that any block this work changes be explainable on screen: readable, clear and good to look at. Market position must show each Presales stage with its chance of winning and the weighted amount.

Assumptions (change them before approving if wrong):
- **Promoted this year** = promotions (Career "grade" lines) dated from Jan 1 of today's year up to today. The demo has two, from 2022 and 2024, so it gets three dated 2026 (for people who already exist).
- **Win rate** = deals won ÷ (won + lost) among Presales deals closed from Jan 1 of today's year up to today. Demo date Oct 16, 2026: 2 won, 3 lost, 40%. The "up N points" note compares with the same period of last year and shows only when that period has a closed deal.
- **Share of voice** = mentions of our company ÷ all mentions of all firms in public articles of the last 12 months. Rank = our place when firms are sorted by mentions; equal counts share a rank. An article we wrote, or a competitor wrote on its own site, is not counted. An article by someone else that names only us is counted.
- **Review rating** = the average of the stars of public reviews, and how many reviews. A review we wrote and a review with no stars are not counted.
- **An AI agent does the searching for Market position.** Each daily run, code fetches the pages on the approved list (https only, size-capped; an approved list of news, event and review pages kept in Insights, starting with fictional demo pages) and gives their text to the agent. The agent finds the articles and reviews in them that name firms from the firm list (us and our competitors) and returns, for each, the link, the date, the firms named, who wrote it (us, a competitor, someone else) and, for a review, the stars. The agent cannot browse the open web itself; it reads only the approved pages. Code checks each link is one of the pages it was given and each firm is in the firm list, saves the records, and does all the counting: the agent never states a share or a rating. Win rate and the pipeline panel stay plain code and Presales data. If the AI call fails, the demo records already saved are used and a word match of the firm names fills the same fields, so the cards still show numbers.
- amax holds no articles or reviews today. The demo gets fictional records marked fictional. Real sources (approved sites, a competitor list: requirement question Q1) are a later change.
- **Pipeline by stage** is read live from Presales, not saved: each open stage (New idea, Lead, Qualified, Proposal, Negotiation) with its chance, its deals, their value and the weighted amount (value × chance ÷ 100). The standard chances are the ones Presales sets (10, 20, 30, 50, 80). A deal whose chance differs from its stage's standard (Claims copilot is at 60% in Proposal) is marked "set by owner".
- The weekly briefing job (daily after change 211) writes the saved copies, as plain code with no AI call, after and never waiting on the AI step.
- Career gives Insights a read through its `contracts.ts` (a module may import only another module's contracts). Articles and reviews are saved in the Insights module's own tables and written through MCP write tools.

## Mock Delta

What changes on screen, and where to see it: [`212-insights-talent-and-market`](../../mock/index.html#212-insights-talent-and-market)

Talent growth shows Promoted this year with its count and share. Market position shows Win rate, Share of voice and Review rating, then a clear "Open pipeline by stage" panel: each stage, its chance, its deals, value and weighted amount, with totals and a plain line saying how weighted is worked out. Each number has a one-line "how it is worked out" under it.

## Acceptance Criteria

1. **AC-1** Career's `contracts.ts` gives Insights the grade changes (promotions) dated between two days, each with the person and the day. A test returns one inside the range and leaves out the day before and the day after.
2. **AC-2** Each run of the weekly briefing job writes one `talent:promotions` copy replacing the previous one: the count from Jan 1 to today, the share of people, a source link to Career, a confidence and today's date. A test runs the job twice and finds one live copy.
3. **AC-3** The demo has three promotions dated in 2026 on or before Oct 16. On the demo date "Promoted this year" shows 3; the 2022 and 2024 ones are not counted. With none this year it shows 0, not "No promotion data yet"; when Career is not installed it says so and writes nothing.
4. **AC-4** Win rate is worked out from Presales deals closed from Jan 1 to today. A test with 2 won and 3 lost returns 40%, and leaves out a deal closed on Dec 31 of last year and one still open.
5. **AC-5** Insights has its own lists of public articles (site, link, date, firms named, who wrote it) and public reviews (site, link, date, stars, who wrote it). Each is written through an MCP write tool that asks for confirm in chat, with the person or agent recorded.
6. **AC-6** Share of voice = our mentions ÷ all mentions over 12 months. A test with 10 mentions of us and 30 of others returns 25%. Articles we or a competitor wrote are left out. Equal counts share a rank.
7. **AC-7** Review rating = the average of the stars. A test with 5, 5, 4, 5 and 3 stars returns 4.4 from 5 reviews. A review we wrote and a review with no stars are left out.
8. **AC-8** Each run of the weekly briefing job writes `market:win-rate` and `market:position`, each replacing the previous copy, each with at least one source link, a confidence and today's date. Every copy this change writes is written by code, and a run where the AI call fails still writes them. A test runs the job twice and finds one live copy of each.
9. **AC-9** The demo holds about 30 fictional articles naming about 8 fictional firms (us among them) and about 12 fictional reviews, all marked fictional. On the demo date the cards show results worked out from them; no market number is typed in code or seed data.
10. **AC-10** Market position shows an "Open pipeline by stage" panel: every open stage in order, each with its chance, its number of deals, their names, their value and its weighted amount, and a stage with no deal still shows with its standard chance. Totals show the open pipeline and the weighted amount. A test with the three demo deals gives 596,000 open and 280,800 weighted, and the stage rows add up to the totals. **Withdrawn 14 Dec 2026:** the product owner removed the pipeline-by-stage panel from Market position (change 213, commit 90fdcebe); its code, test and mock block are removed.
11. **AC-11** The panel says in plain words, under it, that weighted = value × chance of winning, that each stage starts at a standard chance, and that an owner can set another. A deal whose chance differs from its stage's standard is marked "set by owner" (Claims copilot at 60% in Proposal); a test covers it. A line shows the deals closed this year, won and lost, that win rate is worked from. **Withdrawn 14 Dec 2026:** the product owner removed the pipeline-by-stage panel from Market position (change 213, commit 90fdcebe); its code, test and mock block are removed.
12. **AC-12** Every number on Talent growth and Market position (each tile, each stage row) has one plain line under it saying how it is worked out, and a pin that resolves through a read tool to that record or metric. "Show evidence" lists the articles and reviews counted and those left out, with the reason. **Amended 14 Dec 2026 (product owner):** the panel's stage rows were removed from Market position in change 213 (commit 90fdcebe); the tiles keep their explanation lines and pins.
13. **AC-13** The blocks read cleanly on desktop and on a 390 px phone with no sideways scroll, in light and dark themes, by keyboard, with AA contrast and reduced motion respected; checked against the mock by eye.
14. **AC-14** Nothing already on Talent growth or Market position is removed or moved (headcount, attrition, People with AI skills, Certifications, the pins, the source lines).
15. **AC-15** The AI agent step is given the text of the approved pages and returns the articles and reviews it finds (link, date, firms named, who wrote it, stars for a review); a test with a fake AI checks what it is given, that a link not among the pages and a firm outside the firm list are dropped, and that the share and rating are counted by code. A test with a failing AI shows the saved demo records and the word match still produce `market:position` and the run does not fail.

## Tasks

<!-- Added by plan, UI first, then backend, then integration, in tasks.md's task-line
     format: checkbox, `Tn`, em dash, title; then indented Files: and optional Depends: lines. -->

- [x] `T1` — Market position block: the three tiles, the pipeline-by-stage panel and the "how it is worked out" lines, matching the mock (AC-10, AC-11, AC-12, AC-13, AC-14) (the pipeline-by-stage panel part was removed on 14 Dec 2026, see AC-10)
  Files: modules/insights/ui/Market.tsx, modules/insights/ui/insights.css, modules/insights/ui/parts.tsx, modules/insights/pins.ts
- [x] `T2` — Talent growth: Promoted this year tile with its count, share and explanation (AC-3, AC-12, AC-13, AC-14)
  Files: modules/insights/ui/Talent.tsx
  Depends: T1
- [x] `T3` — Career gives Insights promotions between two days, and the demo gets three 2026 promotions (AC-1, AC-3)
  Files: modules/career/contracts.ts, modules/career/server (read), modules/career/fixtures/index.ts
- [x] `T4` — Live pipeline by stage with chances, deals and weighted amounts, and the "set by owner" mark (AC-10, AC-11) (withdrawn 14 Dec 2026, see AC-10)
  Files: modules/presales/contracts.ts, modules/insights/server/live.ts, modules/insights/server/views.ts
  Depends: T1
- [x] `T5` — Public articles and reviews lists in the Insights schema, written through MCP tools, with fictional demo records (AC-5, AC-9)
  Files: modules/insights/db/migrations, modules/insights/server/write.ts, modules/insights/mcp.ts, modules/insights/contracts.ts, modules/insights/fixtures/data.ts, modules/insights/fixtures/index.ts
- [x] `T6` — Win rate, Share of voice and Review rating sums, with their tests (AC-4, AC-6, AC-7)
  Files: modules/insights/server/market.ts, modules/insights/tests/market.test.ts
  Depends: T5
- [x] `T8` — The AI agent searches the approved pages for articles and reviews that name the firms and who wrote them; code fetches the pages, verifies and counts; fallback to saved records and word match (AC-15)
  Files: modules/insights/server/market-agent.ts, modules/insights/server/market.ts, modules/insights/db/migrations, modules/insights/tests/market.test.ts
  Depends: T5, T6
- [x] `T7` — The weekly briefing job writes talent:promotions, market:win-rate and market:position by code, replacing the old copies, even when the AI call fails (AC-2, AC-8)
  Files: modules/insights/server/agents.ts, modules/insights/workflows.ts, modules/insights/tests/agents.test.ts
  Depends: T3, T6, T8

## Verify

**Verdict:** PASS

- AC-1: pass — `promotions.test.ts` (career): a grade change inside the range is returned, the days before and after are left out.
- AC-2: pass — `market-job.test.ts`: each run replaces the promotions copy.
- AC-3: pass — `market-no-career.test.ts` and `market-job.test.ts`: 3 people promoted this year in the demo; without Career the card says so.
- AC-4: pass — `market.test.ts`: win rate is 2 of 5 closed deals, 40%.
- AC-5: pass — `market-tools.test.ts`: `record_article` and `record_review` save a record with who recorded it; one the agent is not allowed is refused.
- AC-6: pass — `market.test.ts`: share of voice 10 of 40 mentions, 25%, leaving out our own and a competitor's articles.
- AC-7: pass — `market.test.ts`: review rating 4.4 from 5 reviews.
- AC-8: pass — `market-job.test.ts`: each run replaces `market:win-rate` and `market:position`, and a run whose AI call fails still writes them.
- AC-9: pass — `market-job.test.ts`: the demo holds 30 fictional articles and 12 fictional reviews, all marked.
- AC-10: withdrawn — the product owner removed the "Open pipeline by stage" panel on 14 Dec 2026 (amendment in this change); not built, not verified.
- AC-11: withdrawn — withdrawn together with AC-10.
- AC-12: pass — screen only, no automated test: the "how it is worked out" lines and pins were checked by the product owner on 18 Dec 2026. The stage-row part is withdrawn with AC-10.
- AC-13: pass — screen only, no automated test: layout, themes and phone width were checked by the product owner on 18 Dec 2026.
- AC-14: pass — screen only: nothing existing was removed; checked by the product owner on 18 Dec 2026.
- AC-15: pass — `market-agent.test.ts`: the agent is given the page text; a link not on the pages and a firm outside the list are dropped.

Also covered: `market-agent.test.ts` AC17, a page that redirects to a private address is not read.

Commands (18 Dec 2026, at the last code commit of this branch): `pnpm test` in modules/insights: 61 files, 164 tests, exit 0; modules/allocations: 34 files, 117 tests, exit 0; modules/career: 6 files, 18 tests, one 5 s timeout under load in `access.test.ts`, which passes alone (exit 0); packages/api: 9 files, 91 tests, exit 0; `pnpm lint` and `pnpm build`: see the Commands line of change 213.
Presets: `specclaw-preset-check .` exit 1, 4,825 findings on this branch against 4,735 on plain main. This branch adds 94 findings by file and rule: 87 are comment lines and 7 are files over 80 lines, all in `modules/insights`, none in other modules except one comment in `modules/delivery/module.ts`. They are not fixed here.
Quality: `specclaw-quality-scan . --gate` exit 2, gate `not_run` (the complexity tool does not run on this machine); duplicated lines 1,034 (2%) across the repo, not compared with main.
Eye comparison not repeated: the product owner said on 18 Dec 2026 that they had already checked the Insights tab and did not want it compared again. No automatic screenshot was taken (Playwright cannot sign in here); no "compared by eye" is claimed for any screen.

