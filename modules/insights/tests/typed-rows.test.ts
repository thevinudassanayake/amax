import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { sharedDb, T } from "./db";

const TYPED = "Nimal Silva has asked for leave Oct 27–30, the week before v2.5.0";
const standing = sql`select 1 from insights.insight where superseded_at is null and body in ('Ayesha Rahman is planned at 120% in December', ${TYPED})`;

describe.skipIf(!hasDb)("211 the two typed risk rows are gone (Postgres)", () => {
  const use = sharedDb();

  it("AC4 no typed risk row stands in a fresh database, and the migration retires one that does", async () => {
    const db = use();
    expect(await db.q(standing)).toHaveLength(0);
    await db.t.owner`with i as (insert into insights.insight (tenant_id, kind, key, title, body, confidence, as_of, recorded_by) values (${T}, 'risk', 'risk:people:CON', 'Contoso Portal', ${TYPED}, 'medium', '2026-10-12', 'job:insights.risk-scan') returning id)
      insert into insights.source (tenant_id, insight_id, label, evidence_ref, position) select ${T}, id, 'leave requests', '/leave', 0 from i`;
    expect(await db.q(standing)).toHaveLength(1);
    await db.t.owner.unsafe(readFileSync(new URL("../db/migrations/0003_retire_typed_risks.sql", import.meta.url), "utf8"));
    expect(await db.q(standing)).toHaveLength(0);
  }, 180_000);
});
