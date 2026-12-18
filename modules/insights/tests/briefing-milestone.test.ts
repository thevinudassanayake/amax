import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { recentEvents } from "../server/events";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("211 a milestone paid in full inside the week is given to the briefing (Postgres)", () => {
  const use = sharedDb();

  it("AC3 a milestone is given only when its invoice reached its total from Oct 12 to Oct 18", async () => {
    const db = use();
    const pay = (invoice: string, amount: number, day: string) => db.t.owner`insert into finance.payment (tenant_id, invoice_id, amount, currency, received_on, recorded_by) select tenant_id, id, ${amount}, currency, ${day}::date, 'test' from finance.invoice where number = ${invoice}`;
    await pay("INV-0909", 36085, "2026-10-11");
    await pay("INV-0913", 15999, "2026-10-15");
    await pay("INV-0914", 26000, "2026-10-16");
    const events = await withTenant(db.app, T, async (tx) => recentEvents(tx, await db.as("maya"), "2026-10-16"));
    const done = events.filter((e) => e.title.startsWith("Payment milestone completed"));
    expect(done.filter((e) => /v2\.2\.[12]/.test(e.title))).toEqual([]);
    expect(done.find((e) => e.title.includes("v2.3.0"))).toMatchObject({ title: "Payment milestone completed: Contoso Portal, v2.3.0 in Prod", asOf: "2026-10-16", body: expect.stringContaining("26,000 USD") });
  }, 180_000);
});
