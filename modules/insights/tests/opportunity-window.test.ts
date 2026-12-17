import { describe, expect, it } from "vitest";
import "./dns";
import { hasDb } from "@amax/db/testdb";
import { createElement } from "react";
import { matchSkills } from "../server/match";
import { researchMarket } from "../server/research";
import { Opportunities } from "../ui/Opportunities";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("opportunities follow the switch (Postgres)", () => {
  const use = sharedDb();

  it("AC5 Next 90 days lists the bench of the next three months, 12 months adds the later months stored for 12 months", async () => {
    const db = use();
    await matchSkills(T);
    const keys = async (horizon: string) => (await db.call<Insights>("maya", "get_insights", { horizon })).opportunities.map((o) => o.key).filter((k) => k?.startsWith("bench:")).sort();
    const [near, far] = [await keys("90d"), await keys("12m")];
    expect(near.every((k) => k! <= "bench:2027-01")).toBe(true);
    expect(near.every((k) => far.includes(k))).toBe(true);
    expect(far.filter((k) => !near.includes(k)).every((k) => k! > "bench:2027-01")).toBe(true);
    expect(far).toContain("bench:2027-01");
  }, 120_000);

  it("AC4 an internet card counts the people free in the chosen window, and shows on both views", async () => {
    const db = use();
    await researchMarket(T, async () => ({ ok: true, text: async () => `<rss><channel><item><title>.NET React QA engineer</title></item></channel></rss>` }));
    const card = async (horizon: string) => (await db.call<Insights>("maya", "get_insights", { horizon })).opportunities.filter((o) => o.key?.startsWith("research:"));
    const [near, far] = [await card("90d"), await card("12m")];
    expect(near.length).toBeGreaterThan(0);
    expect(far.map((c) => c.key)).toEqual(expect.arrayContaining(near.map((c) => c.key)));
    expect(near.every((c) => (c.data.fits as Record<string, number>)["90d"] <= (c.data.fits as Record<string, number>)["12m"])).toBe(true);
    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = (list: typeof near, horizon: string) => renderToStaticMarkup(createElement(Opportunities, { items: list, horizon }));
    const c = near[0];
    const fits = c.data.fits as Record<string, number>;
    expect([html([c], "90d").includes(`${fits["90d"]} people fit`), html([c], "12m").includes(`${fits["12m"]} people fit`)]).toEqual([true, true]);
  }, 240_000);
});
