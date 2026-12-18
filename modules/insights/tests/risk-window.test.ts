import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { Risks } from "../ui/Risks";

const render = async (element: ReturnType<typeof createElement>) => (await import("react-dom/server")).renderToStaticMarkup(element);
const row = (id: string, tab: string, title: string, data: Record<string, unknown>) =>
  ({ id, kind: "risk", key: id, title, body: "", confidence: "high", asOf: "2026-10-16", sources: [{ label: "x", evidenceRef: "/x" }], data: { tab, ...data } }) as unknown as InsightRef;
const delivery = (id: string, title: string, daysLeft: number) => row(`d-${id}`, "delivery", title, { projectId: id, daysLeft, goLive: "2026-10-23", percent: 40 });
const money = (id: string, title: string) => row(`c-${id}`, "commercial", title, { projectId: id, percent: 50, invoiced: 72, left: 28, kind: "Time and materials" });

it("AC2 Commercial lists a project only when it goes live inside the window, and says when", async () => {
  const risks = [delivery("a", "Fleet Tracker", 7), delivery("b", "Far Away", 200), money("a", "Fleet Tracker"), money("b", "Far Away"), money("z", "No Date Yet")];
  const near = await render(createElement(Risks, { risks, tab: "commercial", horizon: "90d" }));
  expect([near.includes("Goes live Oct 23"), near.includes("No Date Yet"), near.includes("Far Away")]).toEqual([true, true, false]);
  expect(await render(createElement(Risks, { risks, tab: "commercial", horizon: "12m" }))).toContain("Far Away");
});
