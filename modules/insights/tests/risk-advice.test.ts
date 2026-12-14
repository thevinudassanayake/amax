import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { deliveryRisk } from "../server/risk-delivery";
import { withAdvice } from "../server/risk-advice";
import { RiskDelivery } from "../ui/RiskDelivery";

const project = { id: "p", key: "p", name: "Fleet Tracker", client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null };
const sched = { id: "p", key: "p", goLiveDate: "2026-11-01", sprintStart: "2026-10-01", sprintDone: 1, tasksLeft: 1 };
const people = { kind: "risk" as const, title: "Fleet", body: "", confidence: "high" as const, asOf: "2026-10-30", sources: [{ label: "x", evidenceRef: "/x" }],
  data: { tab: "people", percent: 40, drop: 30, people: [{ name: "Maya Silva", days: 4 }] } };

it("AC1 each risk row carries a suggestion with the action, the reasons and the expected effect, and shows it in a panel", async () => {
  const row = withAdvice(deliveryRisk(project, sched, "2026-10-30", null)!);
  const advice = row.data!.advice as { action: string; reasons: string[]; effect: string };
  expect(advice.action).toContain("Move the next release to Nov 28");
  expect(advice.reasons).toEqual(["1 task left with 2 days to go", "1 task finished in 29 days"]);
  expect(advice.effect).toContain("27 days delay goes away");
  expect(row.suggestion).toBe(advice.action);
  const person = withAdvice(people).data!.advice as { action: string; reasons: string[] };
  expect(person.action).toContain("Plan cover for Maya Silva's 4 days away");
  expect(person.reasons).toEqual(["Maya Silva: 4 days away", "Logged hours down 30%"]);
  const html = (await import("react-dom/server")).renderToStaticMarkup(createElement(RiskDelivery, { rows: [{ ...row, id: "r" } as unknown as InsightRef] }));
  expect(html).toContain("<summary>Suggestion</summary>");
  expect(html).toContain("Expected effect:");
});
