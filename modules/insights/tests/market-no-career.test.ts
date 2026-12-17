import { sql } from "drizzle-orm";
import "./dns";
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
    await db.t.owner.begin(async (tx) => {
      const [{ id }] = await tx`insert into insights.insight (tenant_id, kind, key, title, as_of, confidence, data, body, recorded_by) values (${T}, 'talent', 'talent:promotions', 'Promoted this year', '2026-01-01', 'high', '{"count":3}', 'x', 'test') returning id`;
      await tx`insert into insights.source (tenant_id, insight_id, label, evidence_ref) values (${T}, ${id}, 'Grade changes', '/hr')`;
    });
    await writeFacts(T, step, async () => ({ ok: false, text: async () => "" }));
    expect((await db.q(sql`select 1 from insights.insight where key = 'talent:promotions' and superseded_at is null`)).length).toBe(0);
    const view = await db.call<Insights>("maya", "get_insights", {});
    expect([view.talent.careerOn, view.talent.promoted]).toEqual([false, null]);
    expect(view.market.win).not.toBeNull();
  }, 300_000);
});
