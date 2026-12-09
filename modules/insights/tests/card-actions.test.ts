import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("210 card actions (Postgres)", () => {
  const use = sharedDb();

  it("AC6 AC7 AC8 See accounts and Plan training appear when the cards call for them, and only to a role that may use them", async () => {
    const db = use();
    await matchSkills(T);
    const cards = async (who: string, as?: string) => (await db.call<Insights>(who, "get_insights", { horizon: "12m" }, as)).opportunities;
    const admin = await cards("sahan"), pm = await cards("sahan", "PM");
    const acts = (o: { data: Record<string, unknown> }) => o.data.actions as string[];
    expect(admin.length).toBeGreaterThan(0);
    for (const o of admin) {
      const deals = Number(o.data.deals ?? 0), people = Number(o.data.fit ?? 0);
      expect(acts(o).includes("See accounts")).toBe(deals > 0);
      expect(acts(o).includes("Plan training")).toBe(deals > people);
    }
    expect(admin.some((o) => acts(o).includes("See accounts"))).toBe(true);
    for (const o of pm) expect(acts(o).includes("Plan training")).toBe(false);
  }, 240_000);
});
