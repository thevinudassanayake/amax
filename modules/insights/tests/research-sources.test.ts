import { createElement } from "react";
import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { Opportunities } from "../ui/Opportunities";

const card = (id: string, title: string, sources: { label: string; evidenceRef: string }[]) => ({ id, key: id, kind: "opportunity", title, body: "", suggestion: null, confidence: "medium", asOf: "2026-10-16", horizon: "90d", scope: null, needs: null, recordedBy: "job", data: { fit: 3 }, sources }) as unknown as InsightRef;

it("AC6 a research card links every public source it read and labels it public, and internal evidence is labelled internal", async () => {
  const items = [card("r", ".NET: demand up 38%", [{ label: "Hacker News jobs (public)", evidenceRef: "https://news.ycombinator.com/jobs" }]),
    card("b", "Bench in Jan", [{ label: "allocations", evidenceRef: "/allocations" }, { label: "the presales board (internal)", evidenceRef: "/presales" }])];
  const html = (await import("react-dom/server")).renderToStaticMarkup(createElement(Opportunities, { items, horizon: "90d" }));
  expect(html).toContain('<a href="https://news.ycombinator.com/jobs">Hacker News jobs (public)</a>');
  expect(html).toContain('<a href="/allocations">allocations (internal)</a>');
  expect(html).toContain('<a href="/presales">the presales board (internal)</a>');
  expect(html).not.toContain("(internal) (internal)");
});
