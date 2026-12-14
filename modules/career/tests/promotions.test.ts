import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { promotionsBetween } from "../contracts";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("212 Career gives promotions between two days (Postgres)", () => {
  const use = sharedDb();

  it("AC1 a grade change inside the range is returned and the day before and the day after are left out", async () => {
    const db = use();
    const between = (from: string, to: string) => db.tx((tx) => promotionsBetween(tx, { from, to }));
    expect((await between("2026-02-02", "2026-04-01")).map((p) => [p.on, p.before, p.after])).toEqual([["2026-02-02", "E4", "E5"], ["2026-04-01", "E2", "E3"]]);
    expect(await between("2026-02-03", "2026-03-31")).toEqual([]);
    expect(await between("2026-01-01", "2026-02-01")).toEqual([]);
    expect((await between("2026-01-01", "2026-10-16")).length).toBe(3);
  }, 120_000);
});
