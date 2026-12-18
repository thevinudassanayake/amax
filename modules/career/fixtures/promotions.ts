import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { contextFor } from "@amax/core/server";
import { getPerson } from "@amax/hr/contracts";

const JOB = "career.fixtures";
const id = (n: number) => `06600000-0000-4000-8000-${String(900 + n).padStart(12, "0")}`;

export const PROMOTIONS = [
  { employeeNo: "LL-0291", on: "2026-02-02", before: "E4", after: "E5" },
  { employeeNo: "LL-0388", on: "2026-04-01", before: "E2", after: "E3" },
  { employeeNo: "LL-0455", on: "2026-07-01", before: "T2", after: "T3" },
];

export async function seedPromotions(tx: Tx, tenantId: string) {
  for (const [i, p] of PROMOTIONS.entries()) {
    const person = await getPerson(tx, contextFor.job(tenantId, JOB), p.employeeNo);
    if (!person) continue;
    await tx.execute(sql`insert into career.history (id, tenant_id, person_id, kind, effective_on, detail, recorded_by, source_module, source_label, source_href)
      values (${id(i)}, ${tenantId}, ${person.id}, 'grade', ${p.on}, ${JSON.stringify({ before: p.before, after: p.after })}::jsonb, ${JOB}, 'hr', 'HR grade change (fictional demo)', ${`/hr/p/${p.employeeNo}`}) on conflict do nothing`);
  }
}
