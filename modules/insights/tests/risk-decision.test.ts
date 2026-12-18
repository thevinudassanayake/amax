import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { scanRisks } from "../server/risk";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("208 decisions on a risk suggestion (Postgres)", () => {
  const use = sharedDb();

  it("AC2 a decision is recorded with who and when, shown on the row, replaced by a later one, and changes nothing in the project", async () => {
    const db = use();
    await scanRisks(T);
    const row = async () => (await db.call<Insights>("maya", "get_insights", {})).risks.find((r) => r.data.advice)!;
    const first = await row();
    expect(first.data.decision).toBeUndefined();
    const before = await db.q(sql`select key, go_live_date from delivery.project order by key`);
    await db.call("maya", "decide_risk_suggestion", { insightId: first.id, decision: "accepted" });
    expect((await row()).data.decision).toMatchObject({ decision: "accepted", by: expect.any(String), on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    await db.call("maya", "decide_risk_suggestion", { insightId: first.id, decision: "dismissed", note: "Date is fixed by the client" });
    expect((await row()).data.decision).toMatchObject({ decision: "dismissed", note: "Date is fixed by the client" });
    expect((await db.q(sql`select decision from insights.decision order by decided_at`)).map((d) => d.decision)).toEqual(["accepted", "dismissed"]);
    expect(await db.q(sql`select key, go_live_date from delivery.project order by key`)).toEqual(before);
    await expect(db.call("maya", "decide_risk_suggestion", { insightId: "11111111-1111-4111-8111-111111111111", decision: "accepted" })).rejects.toThrow(/no such insight/);
    await scanRisks(T);
    expect((await row()).data.decision).toMatchObject({ decision: "dismissed" });
  }, 180_000);
});
