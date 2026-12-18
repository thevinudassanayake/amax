import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { Market } from "../ui/Market";

const row = (key: string, data: Record<string, unknown>) => ({ id: `id-${key}`, kind: "market", key, title: key, body: "x", suggestion: null, confidence: "high", asOf: "2026-12-01", horizon: null, scope: null, needs: null, recordedBy: "job", sources: [], data }) as unknown as InsightRef;
const live = { value: { open: null, weighted: null, count: 0, won: 5, lost: 5 }, sources: [] };
const html = (m: Record<string, unknown>) => renderToStaticMarkup(createElement(Market, { m: { position: null, win: null, pipeline: null, utilisation: null, ...m } as never, horizon: "30d" }));
const pinIds = (h: string) => [...h.matchAll(/data-pin="([^"]+)"/g)].map((x) => JSON.parse(x[1].replaceAll("&quot;", '"')));

describe("win-rate tile reads rate, counts, delta and pin from one source", () => {
  const win = row("market:win-rate", { winRate: 40, won: 4, lost: 6, delta: 10 });
  it("with a stored row, a live pipeline that differs changes nothing in the tile", () => {
    const h = html({ win, pipeline: live });
    expect(h).toContain("40%");
    expect(h).toContain("4 of 10 closed deals won");
    expect(h).toContain("↑ 10 pts");
    expect(pinIds(h).some((p) => JSON.stringify(p).includes("id-market:win-rate"))).toBe(true);
  });
  it("without a stored row, the live figures show with no delta", () => {
    const h = html({ pipeline: live });
    expect(h).toContain("50%");
    expect(h).not.toContain("pts");
  });
});

const POSITION = [
  { name: "no firm marked as us", data: { hasUs: false, rank: null, totalMentions: 40 }, has: "Not measured yet: mark which firm is us", not: "No mention of us" },
  { name: "hasUs missing is treated as not measured", data: { rank: null, totalMentions: 40 }, has: "Not measured yet: mark which firm is us", not: "No mention of us" },
  { name: "us marked, zero mentions", data: { hasUs: true, rank: null, totalMentions: 40 }, has: "No mention of us counted yet, among 40 mentions of all firms", not: "mark which firm" },
] as const;
describe.each(POSITION)("share of voice tile: $name", ({ data, has, not }) => {
  it("says the matching line", () => {
    const h = html({ position: row("market:position", data) });
    expect(h).toContain(has);
    expect(h).not.toContain(not);
  });
});
