import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { recentEvents } from "../server/events";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("211 the demo week (Postgres)", () => {
  const use = sharedDb();

  it("AC5 the demo data has Fleet Tracker v1.7.3 on Oct 13 and Contoso v2.4.0 in Prod on Oct 15 with its milestone invoiced", async () => {
    const db = use();
    const day = (sqlText: string) => db.t.owner.unsafe(sqlText);
    const prod = await day(`select d.at::date::text as day from delivery.deployment d join delivery.release r on r.id = d.release_id join delivery.environment e on e.id = d.environment_id where r.version = 'v2.4.0' and e.is_prod`);
    expect(prod.map((r) => r.day)).toEqual(["2026-10-15"]);
    const flt = await day(`select d.at::date::text as day from delivery.deployment d join delivery.release r on r.id = d.release_id join delivery.environment e on e.id = d.environment_id where r.version = 'v1.7.3' and e.is_prod`);
    expect(flt.map((r) => r.day)).toEqual(["2026-10-13"]);
    const inv = await day(`select i.issued_on::text as day, i.total::numeric::int as total from finance.invoice i join finance.milestone m on m.id = i.milestone_id where m.label = 'v2.4.0 in Prod'`);
    expect(inv).toEqual([{ day: "2026-10-15", total: 60000 }]);
  }, 180_000);

  it("AC6 on Oct 16 the writer is given the four events of the week, each with a source link", async () => {
    const db = use();
    const events = await withTenant(db.app, T, async (tx) => recentEvents(tx, await db.as("maya"), "2026-10-16"));
    const titles = events.filter((e) => !/^(Payment received|Invoice issued)/.test(e.title)).map((e) => e.title).sort();
    expect(titles).toEqual([
      "Payment milestone completed: Contoso Portal, v2.4.0 in Prod",
      "Released to production: Contoso Portal v2.4.0",
      "Released to production: Fleet Tracker v1.7.3",
      "Rolled back in UAT: Fleet Tracker v1.8.0",
    ]);
    expect(events.every((e) => e.sources.length > 0)).toBe(true);
  }, 180_000);
});
