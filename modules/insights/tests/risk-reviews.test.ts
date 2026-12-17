import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { withAdvice } from "../server/risk-advice";
import { RiskDelivery } from "../ui/RiskDelivery";
import { hasDb } from "@amax/db/testdb";
import { deliveryRisk } from "../server/risk-delivery";
import { scanRisks } from "../server/risk";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const p = { id: "p1", key: "FLT", name: "Fleet Tracker", client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null };
const sched = { id: "p1", key: "FLT", goLiveDate: "2026-10-23", sprintStart: "2026-10-12", sprintDone: 5, tasksLeft: 31 };

describe("210 AC3 skipped reviews", () => {
  it("AC3 each skipped review adds to the delivery risk, up to a limit, and the reason names them", () => {
    const none = deliveryRisk(p, sched, "2026-10-16", null)!, some = deliveryRisk(p, sched, "2026-10-16", null, { held: 5, skipped: 2 })!;
    expect(Number(some.data!.percent) - Number(none.data!.percent)).toBe(10);
    expect(some.body).toContain("2 of 5 reviews skipped.");
    expect(some.sources!.map((s) => s.label)).toContain("project reviews");
    expect(deliveryRisk(p, sched, "2026-10-16", null, { held: 9, skipped: 9 })!.data!.percent).toBe(87);
    expect(none.body).not.toContain("reviews skipped");
  });
});

const ON_PACE = { ...sched, sprintDone: 10, tasksLeft: 1 };
const PACE_CASES = [
  { name: "late with skipped reviews", s: sched, reviews: { held: 5, skipped: 3 }, points: 15, late: true },
  { name: "on pace with skipped reviews", s: ON_PACE, reviews: { held: 5, skipped: 3 }, points: 15, late: false },
  { name: "on pace, no skipped reviews", s: ON_PACE, reviews: { held: 5, skipped: 0 }, points: 0, late: false },
] as const;

describe.each(PACE_CASES)("210 AC3 the review points stay apart from the time gap: $name", ({ s, reviews, points, late }) => {
  const row = withAdvice(deliveryRisk(p, s, "2026-10-16", null, reviews)!);
  const d = row.data as Record<string, number>, advice = row.data!.advice as { reasons: string[]; effect: string };

  it("stores the time gap and the review points apart and the score is their sum", () => {
    expect(d.reviewPoints).toBe(points);
    expect(d.percent).toBe(Math.min(95, d.timePercent + points));
  });

  it("the advice names the review points and does not promise the whole risk goes away", () => {
    expect(advice.reasons.some((r) => r.includes("reviews skipped"))).toBe(points > 0);
    expect(advice.effect.includes("skipped reviews stay")).toBe(points > 0);
    if (late && points) expect(advice.effect).not.toMatch(/and the risk falls to about 0%/);
  });

  it("the page labels the figure by what it holds", () => {
    const html = renderToStaticMarkup(createElement(RiskDelivery, { rows: [{ ...row, id: "r" } as unknown as InsightRef] }));
    expect(html.includes("risk: time missing plus skipped reviews")).toBe(points > 0);
    expect(html.includes("of the time is missing")).toBe(points === 0);
    expect(html).toContain("Go-live");
  });
});

describe.skipIf(!hasDb)("210 AC3 skipped reviews (Postgres)", () => {
  const use = sharedDb();

  it("AC3 the demo project with skipped reviews says so on its Projects at risk row", async () => {
    const db = use();
    await scanRisks(T);
    const rows = (await db.call<Insights>("maya", "get_insights", {})).risks.filter((r) => r.data.tab === "delivery");
    expect(rows.find((r) => r.title === "Fleet Tracker")?.body).toMatch(/3 of 5 reviews skipped\./);
    expect(rows.find((r) => r.title === "HR Insights")?.body).not.toMatch(/skipped/);
  }, 240_000);
});
