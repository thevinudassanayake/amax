import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { getRuntime } from "@amax/core/server";

export const liveBriefingIds = (tenantId: string) =>
  withTenant(getRuntime().db, tenantId, async (tx) => (await tx.execute(sql`select id from insights.insight where kind = 'briefing' and superseded_at is null`)).map((r) => r.id as string));

export const retireBriefings = (tenantId: string, ids: string[]) =>
  ids.length ? withTenant(getRuntime().db, tenantId, (tx) => tx.execute(sql`update insights.insight set superseded_at = now() where id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`)) : undefined;
