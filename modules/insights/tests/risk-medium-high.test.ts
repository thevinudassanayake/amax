import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { Risks } from "../ui/Risks";

const render = async (risks: InsightRef[], tab: "delivery" | "commercial" | "people" = "people") => (await import("react-dom/server")).renderToStaticMarkup(createElement(Risks, { risks, tab, horizon: "12m" }));
const row = (id: string, title: string, projectId: string, percent: number) =>
  ({ id, kind: "risk", key: id, title, body: "", confidence: "high", asOf: "2026-10-16", sources: [{ label: "x", evidenceRef: "/x" }], data: { tab: "people", projectId, percent, people: [] } }) as unknown as InsightRef;

it("AC1 a tab lists only Medium and High rows, highest first, and says so when there are none", async () => {
  const html = await render([row("a", "Alpha", "p1", 25), row("b", "Bravo", "p2", 45), row("c", "Charlie", "p3", 72)]);
  expect([html.includes("Alpha"), html.indexOf("Charlie") < html.indexOf("Bravo")]).toEqual([false, true]);
  expect(await render([row("a", "Alpha", "p1", 10)])).toContain("No people projects at Medium or High risk.");
});

it("AC3 a project shows once per tab", async () => {
  const html = await render([row("a", "Fleet Tracker", "p1", 72), row("b", "Fleet Tracker", "p1", 50)]);
  expect(html.split("data-risk=").length - 1).toBe(1);
});
