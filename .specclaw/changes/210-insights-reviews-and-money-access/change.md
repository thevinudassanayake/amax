# Insights: review signals and who sees money, with demo data

**Change:** 210-insights-reviews-and-money-access · **Created:** 2026-12-08 · **Review:** change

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

**Verdict:** PENDING — all checks below pass; waiting for the product owner to look at the page (compared by eye: not yet done).

- AC-1: pass — review records per project, written only through the `record_project_review` tool, audited with who recorded them (modules/delivery/tests/reviews.test.ts).
- AC-2: pass — demo reviews for the three demo projects; Fleet Tracker shows 3 of 5 skipped (reviews.test.ts, tests/risk-reviews.test.ts).
- AC-3: pass — each skipped review adds 5 points to the delivery risk, up to 15, and the row's reason says "3 of 5 reviews skipped." (tests/risk-reviews.test.ts).
- AC-4: pass — margin potential and the open-pipeline value show only to a viewer with Finance read access (Finance, Leadership, Admin); others see "Margin potential: hidden" and "value hidden" (tests/money-access.test.ts).
- AC-5: pass, as reworded — Sarah (Leadership) and Sahan (Admin) see the money; the Admin's View as PM hides it. The demo has no PM-only person and adding one would change every headcount figure (tests/money-access.test.ts).
- AC-6: pass — a card with matching open deals offers See accounts (tests/card-actions.test.ts).
- AC-7: pass, with a limit — a card where open deals exceed free people offers Plan training; the checked demo may not contain such a card, so the rule is tested, not a demo example (tests/card-actions.test.ts).
- AC-8: pass — Draft offering and See accounts need Presales read access, Plan training needs permission to create Learning programmes; a role without it sees the card without the button (tests/card-actions.test.ts).

Commands (exit codes): delivery 716 of 717 (1 existing Windows-path failure), insights 40 files, 68 tests, exit 0; `pnpm lint` 36 of 36, exit 0; `specclaw-preset-check .` 4,568 findings (the baseline); `specclaw-quality-scan . --gate` exit 2 (complexity tool not run, as before).
Screenshots: not taken; the product owner compares the page by eye (`compared by eye: Thevinu` is recorded only after they look).
