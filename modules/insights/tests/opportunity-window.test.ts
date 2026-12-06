import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("opportunities follow the switch (Postgres)", () => {
  const use = sharedDb();

  it("AC1 Next 90 days lists the bench of the next three months, 12 months adds the later months stored for 12 months", async () => {
    const db = use();
    await matchSkills(T);
    const keys = async (horizon: string) => (await db.call<Insights>("maya", "get_insights", { horizon })).opportunities.map((o) => o.key).filter((k) => k?.startsWith("bench:")).sort();
    const [near, far] = [await keys("90d"), await keys("12m")];
    expect(near.every((k) => k! <= "bench:2027-01")).toBe(true);
    expect(near.every((k) => far.includes(k))).toBe(true);
    expect(far.filter((k) => !near.includes(k)).every((k) => k! > "bench:2027-01")).toBe(true);
    expect(far).toContain("bench:2027-01");
  }, 120_000);
});
