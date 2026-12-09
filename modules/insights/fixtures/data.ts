import type { InsightInput } from "../server/write";

// Fictional demo risk rows, replaced by the first risk scan. The briefing, trends, market position and talent cards are
// not typed here: amax works them out from its own records (209 AC-14), and a card with no data is not shown.
type Seed = Omit<InsightInput, "sources" | "scope"> & { by: string; lk?: boolean; sources: [string, string][] };

const RISKS = "insights.risk-scan";
const risk = (tab: string, key: string, title: string, percent: number, trend: string, due: string, body: string, confidence: "high" | "medium" | "low", sources: [string, string][], action: string): Seed =>
  ({ kind: "risk", key: `risk:${tab}:${key}`, title, body, confidence, asOf: "2026-10-12", data: { tab, percent, trend, due, action, project: key }, sources, by: RISKS, lk: true, ...(tab === "people" ? { needs: "hr:read" } : {}) });

export const INSIGHTS: Seed[] = [
  risk("people", "HRI", "HR Insights", 40, "worse", "Retainer", "Ayesha Rahman is planned at 120% in December", "high", [["allocations", "/allocations"]], "Review"),
  risk("people", "CON", "Contoso Portal", 26, "steady", "v2.5.0 due Nov 28", "Nimal Silva has asked for leave Oct 27–30, the week before v2.5.0", "medium", [["leave requests", "/leave"], ["allocations", "/allocations"]], "Review"),
];
