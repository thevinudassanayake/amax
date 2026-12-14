import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";

/** Every person who holds a skill on a team (distinct person and skill), whatever the viewer's hr scope: a count of people we have, not a list of who. */
export async function skillHolders(tx: Tx): Promise<{ personId: string; skill: string }[]> {
  const rows = await tx.execute(sql`select distinct person_id, skill from allocations.member where skill is not null and skill <> ''`);
  return rows.map((r) => ({ personId: r.person_id as string, skill: r.skill as string }));
}
