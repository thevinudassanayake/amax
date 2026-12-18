import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { contextFor } from "@amax/core/server";
import { JOBS } from "../contracts";
import { writeBriefing } from "../server/agents";
import { replaceBriefing } from "../server/briefing-replace";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };
const point = (title: string) => ({ kind: "briefing" as const, title, body: "One sentence.", confidence: "high" as const, asOf: "2026-10-16", sources: [{ label: "delivery releases", evidenceRef: "/delivery" }] });

describe.skipIf(!hasDb)("214 replacing the briefing is one step (Postgres)", () => {
  const use = sharedDb();
  const ctx = () => contextFor.job(T, JOBS.briefing, "user:test");
  const titles = async () => (await use().q(sql`select title from insights.insight where kind = 'briefing' and superseded_at is null order by title`)).map((r) => r.title);

  it.each([
    ["overlapping runs leave one whole live set", [[point("A1"), point("A2")], [point("B1"), point("B2"), point("B3")]], [["A1", "A2"], ["B1", "B2", "B3"]]],
    ["a run with no points retires every older point", [[]], [[]]],
  ])("%s", async (_name, runs, possible) => {
    await replaceBriefing(ctx(), { points: [point("Old")] });
    await Promise.all(runs.map((points) => replaceBriefing(ctx(), { points })));
    expect(possible).toContainEqual(await titles());
  }, 120_000);

  it("a week with no releases, rollbacks or milestones retires last week's points and says so", async () => {
    const db = use();
    await replaceBriefing(ctx(), { points: [point("Last week")] });
    await db.t.owner`update insights.settings set today = '2026-01-07'`;
    const out = await writeBriefing(T, step);
    expect(out.summary).toMatch(/briefing is empty/);
    expect(await titles()).toEqual([]);
    const audit = await db.q(sql`select 1 from core.audit_event where action = 'insights.briefing.replace'`);
    expect(audit.length).toBeGreaterThan(0);
  }, 120_000);
});
