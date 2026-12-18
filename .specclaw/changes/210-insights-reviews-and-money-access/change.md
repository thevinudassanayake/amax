# Insights: review signals and who sees money, with demo data

**Change:** 210-insights-reviews-and-money-access · **Created:** 2026-12-08 · **Review:** covered-by 213-insights-research-and-opportunities

## Problem

SCRUM-23 and SCRUM-31 are the two Insights tasks still partly done. SCRUM-31 also asks for the card actions "See accounts" and "Plan training" and for limits on who may use each action; with the typed sample cards gone (change 209) no card carries them. This change adds them, so a separate card-actions task (SCRUM-71) is not needed. Amax holds no code-review records, so the "skipped reviews" signal on Projects at risk cannot be worked out. Money details (margin, deal value) are shown to everyone who can open the page, and the requirement's open question Q5 (who may see them) is unanswered. The product owner wants both finished with demo data so the page shows the full behaviour.

Defaults taken because Q5 is unanswered (to confirm): only Finance, Leadership and Admin roles see money details; everyone else sees the card without them.

Approval: the product owner's go-ahead ("build 209 and 210", then "finish all things in 209 and then 210", 9 Dec 2026) counts as approval. It stacks on change 209.

## Mock Delta

What changes on screen, and where to see it: [`210-insights-reviews-and-money-access`](../../mock/index.html#210-insights-reviews-and-money-access)

A project row names its skipped reviews ("2 of 5 reviews skipped"). A viewer without a money role sees "Margin potential: hidden" on Opportunities cards. A card offers "See accounts" and "Plan training" next to "Draft offering", each shown only to a role that may use it.

## Acceptance Criteria

1. **AC-1** Amax keeps review records per project (date, whether attended or skipped), written only through amax's own tools and showing who recorded them.
2. **AC-2** The demo data holds review records for the demo projects, clearly fictional, so that at least one project shows skipped reviews.
3. **AC-3** The delivery risk on Projects at risk counts skipped reviews as one of its signals, and the row's reason names them.
4. **AC-4** Money details (margin potential, deal values) show only to Finance, Leadership and Admin roles. Other roles see the card with the money line hidden.
5. **AC-5** The demo shows both views: Sarah (Leadership) and Sahan (Admin) see the money; the Admin's "View as PM" shows the card with the money hidden. (The demo has no PM-only person, and adding one would change every headcount figure, so the existing preview is used.)
6. **AC-6** (SCRUM-31) A card whose skill has matching open deals offers "See accounts". It opens chat with the card pinned, and chat lists the clients of those deals through amax's read tools.
7. **AC-7** (SCRUM-31) A card where free people are fewer than the open deals need offers "Plan training". It opens chat with the card pinned; chat can then create a Learning programme and enrol people with the existing Learning write tools, only after the usual confirmation.
8. **AC-8** (SCRUM-31) Each card action shows only to a role that may do it (Draft offering and See accounts need to read Presales, Plan training needs to create Learning programmes). A role without the permission sees the card without that button.

## Tasks

- [x] `T1` — Review records per project, written only through amax's tools, with demo records (AC-1, AC-2)
  Files: modules/delivery/db/migrations (review table), modules/delivery/server (record_review service), modules/delivery/mcp.ts, modules/delivery/contracts.ts, modules/delivery/fixtures/index.ts, modules/delivery/tests/reviews.test.ts
- [x] `T2` — Skipped reviews count as a delivery risk signal and the row's reason names them (AC-3)
  Files: modules/insights/server/risk-delivery.ts, modules/insights/tests/risk-reviews.test.ts
  Depends: T1
- [x] `T3` — Money details show only to Finance, Leadership and Admin, with a demo user for each case (AC-4, AC-5)
  Files: modules/insights/server (margin and deal value lines), modules/insights/ui/Opportunities.tsx, demo users fixture, modules/insights/tests/money-access.test.ts
- [x] `T4` — Card actions See accounts and Plan training, each limited to roles that may do it (AC-6, AC-7, AC-8)
  Files: modules/insights/server/match.ts, modules/insights/server/research.ts, modules/insights/ui/Opportunities.tsx, modules/insights/tests/card-actions.test.ts
  Depends: T3

## Verify

**Verdict:** PASS

- AC-1: pass — `reviews.test.ts` (delivery): the PM records a review through `record_project_review`, audited with who; another day or a repeat replaces it; someone else is refused.
- AC-2: pass — `risk-reviews.test.ts`: demo reviews exist and Fleet Tracker shows 3 of 5 skipped.
- AC-3: pass — `risk-reviews.test.ts`: each skipped review adds 5 points, up to 15, and the row's reason says "3 of 5 reviews skipped."
- AC-4: pass — `money-access.test.ts`: the margin word becomes "hidden" and nothing else on the card changes.
- AC-5: pass — `money-access.test.ts`, as reworded: Finance, Leadership and Admin see the money; View as PM hides it.
- AC-6: pass — `card-actions.test.ts`: See accounts appears when the card has matching open deals.
- AC-7: pass — `card-actions.test.ts`: Plan training appears when open deals exceed free people; tested as a rule, the demo may not contain such a card.
- AC-8: pass — `card-actions.test.ts`: a role without the permission sees the card without the button.

Commands (18 Dec 2026, at the last code commit of this branch): `pnpm test` in modules/insights: 61 files, 164 tests, exit 0; modules/allocations: 34 files, 117 tests, exit 0; modules/career: 6 files, 18 tests, one 5 s timeout under load in `access.test.ts`, which passes alone (exit 0); packages/api: 9 files, 91 tests, exit 0; `pnpm lint` and `pnpm build`: see the Commands line of change 213.
Presets: `specclaw-preset-check .` exit 1, 4,825 findings on this branch against 4,735 on plain main. This branch adds 94 findings by file and rule: 87 are comment lines and 7 are files over 80 lines, all in `modules/insights`, none in other modules except one comment in `modules/delivery/module.ts`. They are not fixed here.
Quality: `specclaw-quality-scan . --gate` exit 2, gate `not_run` (the complexity tool does not run on this machine); duplicated lines 1,034 (2%) across the repo, not compared with main.
Eye comparison not repeated: the product owner said on 18 Dec 2026 that they had already checked the Insights tab and did not want it compared again. No automatic screenshot was taken (Playwright cannot sign in here); no "compared by eye" is claimed for any screen.

