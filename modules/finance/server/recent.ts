import { sql } from "drizzle-orm";
import { can, type Viewer } from "@amax/auth";
import { isSystemContext, type ServiceContext } from "@amax/core/server";
import type { Tx } from "@amax/db";

export type MoneyEvent = { kind: "payment" | "invoice"; id: string; contractId: string; legalEntityId: string; client: string; number: string; amount: string; currency: string; on: string };

type Reader = Viewer | ServiceContext;
const mayRead = (r: Reader, legalEntityId: string) =>
  "actor" in r ? (r.viewer ? can(r.viewer as Viewer, "finance:read", { legalEntityId }) : isSystemContext(r)) : can(r, "finance:read", { legalEntityId });

export async function recentMoney(tx: Tx, reader: Reader, since: string): Promise<MoneyEvent[]> {
  const rows = await tx.execute(sql`
    select 'payment' as kind, p.id, c.id as contract_id, c.legal_entity_id, c.client, i.number, round(p.amount, 2)::text as amount, p.currency, p.received_on::text as on
      from finance.payment p join finance.invoice i on i.id = p.invoice_id join finance.contract c on c.id = i.contract_id where p.received_on >= ${since}::date
    union all
    select 'invoice', i.id, c.id, c.legal_entity_id, c.client, i.number, round(i.total, 2)::text, i.currency, i.issued_on::text
      from finance.invoice i join finance.contract c on c.id = i.contract_id where i.kind = 'invoice' and i.issued_on >= ${since}::date
    order by 9 desc`);
  return rows.filter((x) => mayRead(reader, x.legal_entity_id as string)).map((x) => ({
    kind: x.kind as MoneyEvent["kind"], id: x.id as string, contractId: x.contract_id as string, legalEntityId: x.legal_entity_id as string, client: x.client as string,
    number: x.number as string, amount: String(x.amount), currency: String(x.currency), on: x.on as string,
  }));
}
