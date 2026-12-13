import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { BRIEFING_KIND, writeBriefing } from "../server/agents";
import { recentEvents } from "../server/events";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };

describe.skipIf(!hasDb)("211 the briefing runs daily and each run replaces the last (Postgres)", () => {
  const use = sharedDb();
  beforeAll(async () => { await use().t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true) on conflict do nothing`; });

  it("AC2 a second run leaves only its own points live, never more than five", async () => {
    const db = use();
    const [event] = await withTenant(db.app, T, async (tx) => recentEvents(tx, await db.as("maya"), "2026-10-16"));
    const point = (title: string) => ({ toolCalls: [{ type: "tool_use" as const, id: title, name: "propose_suggestion", input: { kind: BRIEFING_KIND, target: { type: "insights.briefing", id: "week", label: "This week" }, title, confidence: 0.9,
      proposed: { title, body: `${title}.`, suggestion: "Do the next thing.", confidence: "high", sources: event.sources } } }] });
    const run = async (titles: string[]) => {
      configureAi({ provider: fakeProvider([...titles.map((t) => () => point(t)), () => ({ text: "Done." })]), db: db.app, model: "claude-haiku-5-5" });
      await writeBriefing(T, step);
      return (await db.q(sql`select title from insights.insight where kind = 'briefing' and superseded_at is null order by title`)).map((r) => r.title);
    };
    expect(await run(["First point A", "First point B"])).toEqual(["First point A", "First point B"]);
    expect(await run(["Second point"])).toEqual(["Second point"]);
    expect((await db.q(sql`select 1 from insights.insight where kind = 'briefing'`)).length).toBe(7);
  }, 180_000);
});
