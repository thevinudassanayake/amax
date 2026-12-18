import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { createRegistry } from "@amax/mcp";
import { listProjectReviews } from "../contracts";
import delivery from "../module";
import { proposalDb, T } from "./proposal-db";

describe.skipIf(!hasDb)("210 project reviews (Postgres)", () => {
  let db: Awaited<ReturnType<typeof proposalDb>>;
  let maya: Viewer, kasun: Viewer;
  const registry = createRegistry([delivery]);
  const record = (v: Viewer, projectKey: string, heldOn: string, attended: boolean) => registry.call(v, "record_project_review", { projectKey, heldOn, attended }, { source: "mcp" });
  beforeAll(async () => { db = await proposalDb(); maya = await db.as("maya"); kasun = await db.as("kasun"); }, 120_000);
  afterAll(() => db?.t.drop());

  it("AC1 AC2 the PM records a review, audited with who; another day or a repeat replaces it; someone else is refused; demo projects show skipped reviews", async () => {
    const ids = await db.q(sql`select id, key from delivery.project where key in ('CON', 'FLT') order by key`);
    const [con, flt] = [ids[0].id as string, ids[1].id as string];
    const read = (id: string) => withTenant(db.app, T, (tx) => listProjectReviews(tx, maya, [id], "2026-08-01", "2026-10-16"));
    expect((await read(flt))[0]).toMatchObject({ held: 5, skipped: 3, lastSkipped: "2026-10-09" });
    await expect(record(maya, "CON", "2026-10-14", false)).resolves.toMatchObject({ attended: false });
    const [row] = await db.q(sql`select recorded_by, attended from delivery.project_review where held_on = '2026-10-14'`);
    expect(row).toMatchObject({ attended: false });
    expect(String(row.recorded_by)).toContain("user:");
    expect((await read(con))[0]).toMatchObject({ held: 5, skipped: 2 });
    await record(maya, "CON", "2026-10-14", true);
    expect((await read(con))[0]).toMatchObject({ held: 5, skipped: 1 });
    await expect(record(kasun, "CON", "2026-10-15", false)).rejects.toThrow();
    await expect(record(maya, "NOPE", "2026-10-15", false)).rejects.toThrow(/no project/);
  });
});
