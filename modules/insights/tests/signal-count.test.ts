import { createElement } from "react";
import { expect, it } from "vitest";
import { Src } from "../ui/parts";

const render = async (n: number) => (await import("react-dom/server")).renderToStaticMarkup(createElement(Src, { sources: Array.from({ length: n }, (_, i) => ({ label: `s${i}`, evidenceRef: `/s${i}` })), confidence: "high", asOf: "2026-10-12" }));

it("AC1 every From line says how many signals it rests on, before its confidence", async () => {
  expect(await render(3)).toMatch(/3 signals[^]*high confidence/);
  expect(await render(1)).toContain("1 signal;");
});
