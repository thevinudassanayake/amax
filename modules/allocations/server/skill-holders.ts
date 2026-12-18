import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { listPeople } from "@amax/hr/contracts";

export async function skillHolders(tx: Tx, v: Viewer): Promise<{ personId: string; skill: string }[]> {
  const rows = await tx.execute(sql`select distinct person_id, skill from allocations.member where skill is not null and skill <> ''`);
  const seen = new Set((await listPeople(tx, v, { ids: [...new Set(rows.map((r) => r.person_id as string))] })).map((p) => p.id));
  return rows.filter((r) => seen.has(r.person_id as string)).map((r) => ({ personId: r.person_id as string, skill: r.skill as string }));
}
