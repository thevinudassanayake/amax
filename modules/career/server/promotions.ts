import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";

export type Promotion = { personId: string; on: string; before: string; after: string };

export async function promotionsBetween(tx: Tx, range: { from: string; to: string }): Promise<Promotion[]> {
  const rows = await tx.execute(sql`select person_id, effective_on::text as day, detail->>'before' as before, detail->>'after' as after from career.history
    where kind = 'grade' and effective_on between ${range.from}::date and ${range.to}::date order by effective_on, person_id`);
  return rows.map((r) => ({ personId: r.person_id as string, on: r.day as string, before: r.before as string, after: r.after as string }));
}
