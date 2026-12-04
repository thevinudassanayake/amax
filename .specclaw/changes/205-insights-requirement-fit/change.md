# Insights: the page follows the requirement (briefing, window, risk level, opportunity order)

**Change:** 205-insights-requirement-fit · **Created:** 2026-12-04 · **Review:** change

## Problem

A check of the Insights page against the Insights Page Requirement v0.1 found four gaps that need no new data. This week's briefing writes at most three points, some with four sentences, and never says to include good news. The Commercial and People tabs ignore the Next 90 days / 12 months switch. The risk rows show a percentage with a colour but no High, Medium or Low word, and colour at 25% where the requirement says 30%. The Opportunities cards come in stored order, not by demand and fit.

## Mock Delta

What changes on screen, and where to see it: [`205-insights-requirement-fit`](../../mock/index.html#205-insights-requirement-fit)

Projects at risk rows (Delivery and People) show a small level word, High, Medium or Low, beside the percentage, coloured to match. The Commercial row says "Goes live Oct 23" under the project name. On the Commercial and People tabs a project that goes live after the chosen window is not listed. Opportunities cards are ordered by demand, then people fit.

## Acceptance Criteria

1. **AC-1** This week's briefing asks the writer for three to five points, each summary at most three sentences, one project per point, and one good-news point when there is one. A point whose summary is longer than three sentences is not saved.
2. **AC-2** On the Commercial and People tabs, a project is listed only when its go-live date falls inside the chosen window (90 days or 12 months); a project with no go-live date is still listed. The Commercial row shows "Goes live <date>".
3. **AC-3** Every Delivery and People risk row shows High (60% and over), Medium (30% to 59%) or Low (under 30%) beside its percentage, and the colours change at the same cut-offs. The health board's behind / tight / on-track rule uses the same 60 and 30.
4. **AC-4** Opportunities cards are ordered by demand trend (highest first), then by people fit; cards with no demand figure come after.

## Tasks

- [x] `T1` — Risk rows say High, Medium or Low, with the 60 and 30 cut-offs on the rows and the health board (AC-3)
  Files: modules/insights/ui/RiskLine.tsx, modules/insights/ui/RiskDelivery.tsx, modules/insights/ui/RiskPeople.tsx, modules/insights/ui/insights.css, modules/insights/server/health-delivery.ts, modules/insights/tests/delivery-level.test.ts, modules/insights/tests/risk-level.test.ts
- [ ] `T2` — Commercial and People list only projects that go live inside the window, and Commercial says when (AC-2)
  Files: modules/insights/ui/Risks.tsx, modules/insights/ui/RiskCommercial.tsx, modules/insights/tests/risk-window.test.ts
- [ ] `T3` — Opportunities ordered by demand, then people fit (AC-4)
  Files: modules/insights/ui/Opportunities.tsx, modules/insights/tests/opportunity-order.test.ts
- [ ] `T4` — Briefing: three to five points, at most three sentences, one project per point, good news (AC-1)
  Files: modules/insights/server/agents.ts, modules/insights/tests/briefing-length.test.ts

## Verify
