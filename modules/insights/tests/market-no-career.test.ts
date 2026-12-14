import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { writeFacts } from "../server/facts-job";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };

describe.skipIf(!hasDb)("212 without Career (Postgres)", () => {
  const use = sharedDb(["career"]);

  it("AC3 without Career, Promoted this year says so and no promotions copy is written; the market figures still are", async () => {
    const db = use();
    await writeFacts(T, step, async () => ({ ok: false, text: async () => "" }));
    expect((await db.q(sql`select 1 from insights.insight where key = 'talent:promotions'`)).length).toBe(0);
    const view = await db.call<Insights>("maya", "get_insights", {});
    expect([view.talent.careerOn, view.talent.promoted]).toEqual([false, null]);
    expect(view.market.win).not.toBeNull();
  }, 300_000);
});
