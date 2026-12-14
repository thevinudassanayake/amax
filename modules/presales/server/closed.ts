import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { numberOf } from "../contracts";
import { LIVE } from "./sql";

export type ClosedDeal = { number: string; title: string; stage: "won" | "lost"; closedOn: string };

export async function closedDeals(tx: Tx, range: { from: string; to: string }): Promise<ClosedDeal[]> {
  const rows = await tx.execute(sql`select o.number, o.title, o.stage, o.closed_at::date::text as closed_on from presales.opportunity o
    where ${LIVE} and o.stage in ('won', 'lost') and o.closed_at::date between ${range.from}::date and ${range.to}::date order by o.closed_at, o.number`);
  return rows.map((r) => ({ number: numberOf(Number(r.number)), title: r.title as string, stage: r.stage as "won" | "lost", closedOn: r.closed_on as string }));
}
