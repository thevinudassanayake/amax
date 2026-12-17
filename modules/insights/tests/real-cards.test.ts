import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Insights } from "../server/views";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("209 AC14 no typed cards (Postgres)", () => {
  const use = sharedDb();

  it("AC14 the briefing, trend, market and talent cards are not typed in; a card with no data is simply absent", async () => {
    const db = use();
    const r = await db.call<Insights>("maya", "get_insights", { horizon: "12m" });
    expect(r.briefing.map((b) => b.data.fictional)).toEqual([true, true, true, true]);
    expect(r.trends.length).toBeGreaterThan(0);
    expect(r.trends.every((t) => (t.data as { demo?: boolean }).demo === true)).toBe(true);
    expect([r.market.position?.recordedBy, r.market.win?.recordedBy, r.talent.promoted?.recordedBy]).toEqual(Array(3).fill("job:insights.briefing"));
    expect(r.talent.aiSkills).toBeNull();
    const typed = await db.q(await import("drizzle-orm").then(({ sql }) => sql`select count(*)::int n from insights.insight where kind in ('briefing', 'trend', 'market', 'talent') and recorded_by like '%fixtures%'`));
    expect(typed[0].n).toBe(0);
    expect(r.market.pipeline).toBeTruthy();
  }, 240_000);
});
