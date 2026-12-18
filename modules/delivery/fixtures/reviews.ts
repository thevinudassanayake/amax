import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";

const REVIEWS: [project: string, heldOn: string, attended: boolean][] = [
  ["FLT", "2026-08-21", true], ["FLT", "2026-09-04", false], ["FLT", "2026-09-18", true], ["FLT", "2026-10-02", false], ["FLT", "2026-10-09", false],
  ["CON", "2026-09-04", true], ["CON", "2026-09-18", true], ["CON", "2026-10-02", true], ["CON", "2026-10-09", false],
  ["HRI", "2026-09-11", true], ["HRI", "2026-10-02", true],
];

export async function seedReviews(tx: Tx, tenantId: string, ids: Record<string, string>) {
  for (const [key, heldOn, attended] of REVIEWS)
    await tx.execute(sql`insert into delivery.project_review (tenant_id, project_id, held_on, attended, note, recorded_by)
      values (${tenantId}, ${ids[key]}, ${heldOn}, ${attended}, ${attended ? null : "Not attended (fictional demo record)"}, 'user:fixture') on conflict (project_id, held_on) do nothing`);
}
