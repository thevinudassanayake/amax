import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { RiskLine, levelWord } from "../ui/RiskLine";

const render = async (element: ReturnType<typeof createElement>) => (await import("react-dom/server")).renderToStaticMarkup(element);
const row = { id: "d1", title: "Fleet Tracker", data: {}, sources: [] } as unknown as InsightRef;

it("AC3 a risk row says High from 60%, Medium from 30% and Low under 30%", async () => {
  expect([72, 60, 59, 30, 29, 0].map(levelWord)).toEqual(["High", "High", "Medium", "Medium", "Low", "Low"]);
  const html = await render(createElement(RiskLine, { r: row, tone: "x", sub: "", mid: "", big: 45, label: "of the time is missing", button: "Ask amax", prompt: "p", level: true }));
  expect(html).toContain("Medium");
});
