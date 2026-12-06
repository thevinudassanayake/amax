import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("bench cards show internal demand (Postgres)", () => {
  const use = sharedDb();

  it("AC2 a bench card carries an 8-quarter chart of new opportunities, the year-on-year demand and an internal source", async () => {
    const db = use();
    await matchSkills(T);
    const card = (await db.call<Insights>("maya", "get_insights", { horizon: "12m" })).opportunities.find((o) => o.key?.startsWith("bench:"))!;
    const spark = card.data.spark as number[];
    const [{ n }] = await db.q(sql`select count(*)::int as n from presales.opportunity where removed_at is null and created_at >= '2025-01-01' and created_at < '2027-01-01'`);
    expect([spark.length, spark.reduce((a, b) => a + b, 0)]).toEqual([8, n]);
    expect(String(card.data.foot)).toMatch(/New deals (up|down) \d+% on a year ago|New deals steady on a year ago/);
    expect(card.sources.map((s) => s.label)).toContain("the presales board (internal)");
  }, 120_000);
});
