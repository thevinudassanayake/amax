import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { recentEvents } from "../server/events";
import { sharedDb, T } from "./db";

const DAYS = ["2026-10-11", "2026-10-12", "2026-10-18", "2026-10-19"];

describe.skipIf(!hasDb)("211 the briefing reads one Monday-to-Sunday week (Postgres)", () => {
  const use = sharedDb();

  it("AC1 only events dated Oct 12 to Oct 18 reach the writer when today is Oct 16", async () => {
    const db = use();
    for (const day of DAYS) await db.t.owner`insert into finance.payment (tenant_id, invoice_id, amount, currency, received_on, recorded_by) select tenant_id, id, 100, currency, ${day}::date, 'test' from finance.invoice where number = 'INV-0914'`;
    const events = await withTenant(db.app, T, async (tx) => recentEvents(tx, await db.as("maya"), "2026-10-16"));
    expect(events.filter((e) => e.title.startsWith("Payment received")).map((e) => e.asOf).sort()).toEqual(["2026-10-12", "2026-10-16", "2026-10-18"]);
    expect(events.every((e) => e.asOf >= "2026-10-12" && e.asOf <= "2026-10-18")).toBe(true);
  }, 180_000);
});
