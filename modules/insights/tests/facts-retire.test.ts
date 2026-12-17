import { sql } from "drizzle-orm";
import "./dns";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { writeFacts } from "../server/facts-job";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };
const offline = async () => ({ ok: false, text: async () => "" });

describe.skipIf(!hasDb)("214 a figure with nothing to count is retired, not left live (Postgres)", () => {
  const use = sharedDb();
  const live = async (key: string) => (await use().q(sql`select 1 from insights.insight where key = ${key} and superseded_at is null`)).length;

  it.each([
    ["no deal closed yet this year", "market:win-rate", async (db: ReturnType<typeof use>) => { await db.t.owner`update insights.settings set today = '2027-01-02'`; }],
    ["no article or review to count", "market:position", async (db: ReturnType<typeof use>) => { await db.t.owner`delete from insights.article`; await db.t.owner`delete from insights.review`; }],
  ])("%s retires %s and audits it", async (_name, key, empty) => {
    const db = use();
    await writeFacts(T, step, offline);
    expect(await live(key)).toBe(1);
    await empty(db);
    await writeFacts(T, step, offline);
    expect(await live(key)).toBe(0);
    expect((await db.q(sql`select 1 from core.audit_event where action = 'insights.insight.retire-keys'`)).length).toBeGreaterThan(0);
  }, 240_000);
});
