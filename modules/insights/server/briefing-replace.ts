import { sql } from "drizzle-orm";
import { z } from "zod";
import { defineService } from "@amax/core/server";
import { EVENTS, type InsightRecorded } from "../contracts";
import { by } from "./read";
import { InsightInput, writeInsight } from "./write";

export const replaceBriefing = defineService({
  name: "insights.briefing.replace", action: "insights:record", resource: "insights.insight", input: z.object({ points: z.array(InsightInput).max(5) }),
  async run(tx, a, ctx) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`insights.briefing:${ctx.tenantId}`}))`);
    const retired = await tx.execute(sql`update insights.insight set superseded_at = now() where kind = 'briefing' and superseded_at is null returning id`);
    const written = [];
    for (const p of a.points) written.push(await writeInsight(tx, ctx, p));
    const events = written.map((w) => ({ name: EVENTS.recorded, payload: { insightId: w.id, kind: w.kind, sources: w.sources, by: by(ctx) } satisfies InsightRecorded }));
    return { result: { recorded: written.length, retired: retired.length }, resourceId: ctx.tenantId, after: { recorded: written.length, retired: retired.length }, events };
  },
});
