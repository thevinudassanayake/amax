import { createElement } from "react";
import { expect, it } from "vitest";
import { Risks } from "../ui/Risks";

const render = async (tab: "delivery" | "commercial" | "people") => (await import("react-dom/server")).renderToStaticMarkup(createElement(Risks, { risks: [], tab, horizon: "90d" }));

it("AC5 each tab says what it adds", async () => {
  expect(await render("delivery")).toContain("will the date hold?");
  expect(await render("commercial")).toContain("is invoicing keeping up with the calendar?");
  expect(await render("people")).toContain("do leave or low hours put the plan at risk?");
});
