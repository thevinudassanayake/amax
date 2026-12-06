import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { withTrend } from "../server/risk-trend";
import { RiskCommercial } from "../ui/RiskCommercial";
import { RiskPeople } from "../ui/RiskPeople";

const row = (data: Record<string, unknown>) => ({ kind: "risk" as const, title: "Fleet Tracker", body: "", confidence: "high" as const, asOf: "2026-10-16", sources: [{ label: "x", evidenceRef: "/x" }], data });
const ref = (data: Record<string, unknown>) => ({ ...row(data), id: "r", key: "r" }) as unknown as InsightRef;
const render = async (el: ReturnType<typeof createElement>) => (await import("react-dom/server")).renderToStaticMarkup(el);

it("AC2 Commercial and People rows show worse, steady or better from the previous run's percentage", async () => {
  const trends = [[40, 60], [60, 40], [50, 52], [null, 50]].map(([before, now]) => withTrend(row({ percent: now }), before)?.data?.trend);
  expect(trends).toEqual(["worse", "better", "steady", "steady"]);
  expect(withTrend(row({ invoiced: 10 }), 40)?.data?.trend).toBeUndefined();
  expect(await render(createElement(RiskCommercial, { rows: [ref({ percent: 60, invoiced: 20, trend: "worse" })] }))).toContain("↓ worse");
  expect(await render(createElement(RiskPeople, { rows: [ref({ percent: 30, trend: "better", people: [] })] }))).toContain("↑ better");
});
