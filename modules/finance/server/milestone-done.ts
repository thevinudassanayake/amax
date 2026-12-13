import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { mayRead, type Reader } from "./reader";

export type MilestoneDone = { milestoneId: string; contractId: string; projectId: string; legalEntityId: string; client: string; label: string; total: string; currency: string; paidOn: string };

export async function milestonesPaidInFull(tx: Tx, reader: Reader, from: string, to: string): Promise<MilestoneDone[]> {
  const rows = await tx.execute(sql`
    with settled as (
      select i.milestone_id, i.total, i.currency,
        (select min(x.received_on) from (select p.received_on, sum(p.amount) over (order by p.received_on, p.created_at) as running
          from finance.payment p where p.invoice_id = i.id) x where x.running >= i.total) as paid_on
      from finance.invoice i where i.kind = 'invoice' and i.milestone_id is not null)
    select m.id, m.label, c.id as contract_id, c.project_id, c.legal_entity_id, c.client, round(sum(s.total), 2)::text as total, max(s.currency) as currency, max(s.paid_on)::text as paid_on
      from settled s join finance.milestone m on m.id = s.milestone_id join finance.contract c on c.id = m.contract_id
      group by m.id, m.label, c.id, c.project_id, c.legal_entity_id, c.client
      having bool_and(s.paid_on is not null) and max(s.paid_on) between ${from}::date and ${to}::date
      order by max(s.paid_on) desc`);
  return rows.filter((r) => mayRead(reader, r.legal_entity_id as string)).map((r) => ({
    milestoneId: r.id as string, contractId: r.contract_id as string, projectId: r.project_id as string, legalEntityId: r.legal_entity_id as string,
    client: r.client as string, label: r.label as string, total: String(r.total), currency: String(r.currency), paidOn: r.paid_on as string,
  }));
}
