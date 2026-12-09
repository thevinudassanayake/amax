import { sql } from "drizzle-orm";
import { z } from "zod";
import { assertCan, viewerOf } from "@amax/auth";
import { defineService } from "@amax/core/server";
import type { Tx } from "@amax/db";
import { MANAGE } from "./manager";
import { notFound } from "./refusal";
import { mayRead, type Reader } from "./schedule";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "give the day as YYYY-MM-DD").refine((s) => new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s, "that is not a real day");
export const ReviewInput = z.object({
  projectKey: z.string(), heldOn: day.describe("The day the review was due or held"),
  attended: z.boolean().describe("true if it was held and attended; false if it was skipped"), note: z.string().max(300).optional(),
});

export const recordReview = defineService({
  scoped: true, name: "delivery.project.review", action: MANAGE, resource: "delivery.project", input: ReviewInput,
  async run(tx, input, ctx) {
    const [p] = await tx.execute(sql`select id from delivery.project where key = ${input.projectKey} for update`);
    if (!p) throw notFound(`no project ${input.projectKey}`);
    const v = viewerOf(ctx);
    if (v) assertCan(v, MANAGE, { projectId: p.id as string });
    const by = ctx.onBehalfOf ? `${ctx.actor.id} for ${ctx.onBehalfOf}` : ctx.actor.id;
    const [row] = await tx.execute(sql`insert into delivery.project_review (tenant_id, project_id, held_on, attended, note, recorded_by)
      values (${ctx.tenantId}, ${p.id}, ${input.heldOn}, ${input.attended}, ${input.note ?? null}, ${by})
      on conflict (project_id, held_on) do update set attended = excluded.attended, note = excluded.note, recorded_by = excluded.recorded_by, recorded_at = now() returning id`);
    return { result: { projectKey: input.projectKey, heldOn: input.heldOn, attended: input.attended }, resourceId: row.id as string, after: { attended: input.attended } };
  },
});

export type ProjectReviews = { projectId: string; held: number; skipped: number; lastSkipped: string | null };

export async function listProjectReviews(tx: Tx, reader: Reader, projectIds: string[], from: string, to: string): Promise<ProjectReviews[]> {
  if (!projectIds.length) return [];
  const rows = await tx.execute(sql`select pr.id, pr.legal_entity_id, count(r.id)::int as held, count(r.id) filter (where not r.attended)::int as skipped,
      max(r.held_on) filter (where not r.attended)::text as last_skipped
    from delivery.project pr join delivery.project_review r on r.project_id = pr.id and r.held_on between ${from} and ${to}
    where pr.id in (${sql.join(projectIds.map((id) => sql`${id}::uuid`), sql`, `)}) group by pr.id, pr.legal_entity_id`);
  return rows.filter((r) => mayRead(reader, { legalEntityId: (r.legal_entity_id as string | null) ?? null, projectId: r.id as string }))
    .map((r) => ({ projectId: r.id as string, held: Number(r.held), skipped: Number(r.skipped), lastSkipped: (r.last_skipped as string | null) ?? null }));
}
