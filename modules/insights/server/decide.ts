import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@amax/db";
import { defineService } from "@amax/core/server";
import { EVENTS, type InsightRef, type RiskDecided } from "../contracts";
import { asDay, by } from "./read";

export const DECISIONS = ["accepted", "changed", "dismissed"] as const;
export const DECIDE = "insights:decide";

export const DecisionInput = z.object({
  insightId: z.uuid().describe("The Projects at risk row the suggestion is on"), decision: z.enum(DECISIONS),
  note: z.string().max(500).nullish().describe("What the person changed, or why they dismissed it"),
});

export const decideRisk = defineService({
  name: "insights.risk.decide", action: DECIDE, resource: "insights.decision",
  input: DecisionInput.extend({ byName: z.string().min(1).max(200).optional() }),
  async run(tx, a, ctx) {
    const [row] = await tx.execute(sql`select key, suggestion from insights.insight where id = ${a.insightId} and key like 'risk:%' and superseded_at is null and dismissed_at is null and suggestion is not null`);
    if (!row) throw Object.assign(new Error("no current risk suggestion with that id"), { code: "not_found" });
    const [d] = await tx.execute(sql`insert into insights.decision (tenant_id, insight_key, insight_id, suggestion, decision, note, decided_by, decided_by_name)
      values (${ctx.tenantId}, ${row.key as string}, ${a.insightId}, ${row.suggestion as string}, ${a.decision}, ${a.note ?? null}, ${by(ctx)}, ${a.byName ?? by(ctx)}) returning id`);
    const payload: RiskDecided = { insightKey: row.key as string, decision: a.decision, by: by(ctx) };
    return { result: { decisionId: d.id as string, decision: a.decision }, resourceId: d.id as string, after: { key: row.key, decision: a.decision }, events: [{ name: EVENTS.decided, payload }] };
  },
});

export async function withDecisions(tx: Tx, risks: InsightRef[]): Promise<InsightRef[]> {
  const keys = risks.flatMap((r) => (r.key ? [r.key] : []));
  if (!keys.length) return risks;
  const rows = await tx.execute(sql`select distinct on (insight_key) insight_key, suggestion, decision, note, decided_by_name, decided_at from insights.decision
    where insight_key in (${sql.join(keys.map((k) => sql`${k}`), sql`, `)}) order by insight_key, decided_at desc`);
  const latest = new Map(rows.map((r) => [r.insight_key as string, r]));
  return risks.map((r) => {
    const d = latest.get(r.key ?? "");
    return d && d.suggestion === r.suggestion ? { ...r, data: { ...r.data, decision: { decision: d.decision, by: d.decided_by_name, on: asDay(d.decided_at), note: d.note } } } : r;
  });
}
