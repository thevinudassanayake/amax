# Insights: suggestion panel with saved decisions, events in the briefing, and internet research

**Change:** 208-insights-finish-not-yet · **Created:** 2026-12-06 · **Review:** change

## Problem

Seven requirements from the Insights Page Requirement are still "Not yet" in the checks report (1.1, 1.2, 2.1, 3.6, 3.7, 4.1, 4.6). On Projects at risk the row button only opens chat: there is no suggestion panel and nothing records a decision. The briefing reads other cards but not the events that matter (a production release, a rollback, a payment received), and it only runs on Monday. The Opportunities cards that are not typed samples come only from the bench; nothing reads the internet, and no source is an internet link.

This change finishes all seven. Internet research needs a list of public sources; this proposal names a default list for the product owner to approve (see Sources below). The three "Partly" rows (3.1, 4.4, 4.5) stay out: amax holds no data for them.

Approval: the product owner asked on 6 Dec 2026 to finish all the "Not yet" requirements at once. This proposal still needs their approval, including the source list, before any code.

## Sources (default list, needs approval)

Public, free, no sign-in, read with a plain GET. Each is a job-listing or market-news feed, so each shows what employers and the market are asking for:

1. Hacker News job posts (https://hn.algolia.com/api/v1/search_by_date?tags=job)
2. We Work Remotely, programming jobs (https://weworkremotely.com/categories/remote-programming-jobs.rss)
3. TechCrunch (https://feeds.feedburner.com/TechCrunch/)

Reading them sends nothing about BISTEC, its clients or its people. The product owner can add, remove or replace any of these; a change to the list is a small change of its own.

## Mock Delta

What changes on screen, and where to see it: [`208-insights-finish-not-yet`](../../mock/index.html#208-insights-finish-not-yet)

Each Projects at risk row gets a "Suggestion" button that opens a panel under the row: what Amax suggests, why (with figures), and the expected effect, then Accept, Change, Dismiss and Discuss, each opening chat with the project pinned. Once a decision is saved the row says "Accepted by <name> on <date>". The briefing can lead with "Released to production" or "Payment received" points, and refreshes within minutes of a release or payment. Opportunities gets cards from the internet ("Demand up 38% in public job listings"), each with a linked public source and the bench people who fit.

## Acceptance Criteria

1. **AC-1** Each Projects at risk row (Delivery, Commercial and People) has a Suggestion panel written by the risk scan: the suggested action, the reasons with figures, and the expected effect. Opening it changes nothing in the project.
2. **AC-2** A suggestion can be accepted, changed or dismissed, with an optional note. The decision is recorded with who and when, the row shows "Accepted by <name> on <date>" (or Changed, Dismissed), and a later decision replaces the shown one while the earlier ones stay on record. It is written only through an MCP tool after chat's confirm; no form on the page. Nothing in any plan, date, resource or task changes by itself.
3. **AC-3** The briefing writer is given the recent events it can see: production releases and rollbacks, payments received and invoices issued, with a link to each record. A point built on an event shows that event as its source.
4. **AC-4** A release deployed to production, a rollback and a payment recorded each start a briefing refresh without any manual step, at most once an hour.
5. **AC-5** A weekly research job reads the approved public sources, counts the mentions of each bench skill's topics, and records one Opportunities card per skill with mentions: the demand trend against the previous run ("Demand up 38%", "down", "steady", or "New this week" on the first run), a chart of the runs so far (at most eight), and the number of bench people with that skill. Cards are ordered by trend strength, then fit.
6. **AC-6** Every research card names the internet sources it used, each a link to the page it was read from, labelled as a public source. Internal evidence on a card stays labelled internal.
7. **AC-7** The research job only reads public pages (a GET with a generic client name); it sends no data from amax. A source that fails or is slow is skipped and the job result says which.

## Tasks

- [x] `T1` — Each risk row has a Suggestion panel with the action, reasons and expected effect (AC-1)
  Files: modules/insights/ui/RiskAdvice.tsx, modules/insights/ui/RiskLine.tsx, modules/insights/server/risk-advice.ts, modules/insights/server/risk-rows.ts, modules/insights/ui/insights.css, modules/insights/tests/risk-advice.test.ts
- [x] `T2` — Decisions on a suggestion are recorded with who and when and shown on the row (AC-2)
  Files: modules/insights/db/migrations/0002_decision.sql, modules/insights/server/decide.ts, modules/insights/server/views.ts, modules/insights/contracts.ts, modules/insights/module.ts, modules/insights/mcp.ts, modules/insights/chat-rules.ts, modules/insights/README.md, modules/insights/ui/RiskAdvice.tsx, modules/insights/ui/advice.css, modules/insights/tests/risk-decision.test.ts, modules/insights/tests/standard.test.ts
  Depends: T1
- [x] `T3` — The briefing reads releases, rollbacks, payments and invoices (AC-3)
  Files: modules/delivery/contracts.ts, modules/delivery/server/recent.ts, modules/finance/contracts.ts, modules/finance/server/recent.ts, modules/insights/server/events.ts, modules/insights/server/agents.ts, modules/insights/server/briefing-points.ts, modules/insights/tests/briefing-events.test.ts
- [x] `T4` — A release, rollback or payment refreshes the briefing (AC-4)
  Files: modules/insights/server/refresh.ts, modules/insights/module.ts, modules/insights/tests/briefing-refresh.test.ts
  Depends: T3
- [x] `T5` — A weekly research job records internet demand cards for bench skills (AC-5, AC-7)
  Files: modules/insights/server/research.ts, modules/insights/server/research-sources.ts, modules/insights/contracts.ts, modules/insights/workflows.ts, modules/insights/tests/research.test.ts
- [x] `T6` — Research cards link their public sources and keep internal evidence labelled (AC-6)
  Files: modules/insights/ui/Opportunities.tsx, modules/insights/tests/opportunity-order.test.ts, modules/insights/tests/research-sources.test.ts
  Depends: T5
