import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { LIVE } from "./sql";

const quarterOf = (day: string) => Number(day.slice(0, 4)) * 4 + Math.floor((Number(day.slice(5, 7)) - 1) / 3);

export async function createdPerQuarter(tx: Tx, today: string, quarters = 8): Promise<number[]> {
  const now = quarterOf(today), counts = Array.from({ length: quarters }, () => 0);
  const rows = await tx.execute(sql`select o.created_at::date::text as day from presales.opportunity o where ${LIVE}`);
  for (const r of rows) {
    const back = now - quarterOf(r.day as string);
    if (back >= 0 && back < quarters) counts[quarters - 1 - back]++;
  }
  return counts;
}
