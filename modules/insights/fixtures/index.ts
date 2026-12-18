import { sql } from "drizzle-orm";
import type { FixtureSeed } from "@amax/core";
import { contextFor } from "@amax/core/server";
import { listPeople } from "@amax/hr/contracts";
import { writeInsight } from "../server/write";
import { benchRows } from "./bench";
import { DEMO_CARDS, INSIGHTS } from "./data";
import { seedMarket, seedNews } from "./market";

export const insightsFixtures: FixtureSeed = async ({ tx, tenantId, shared }) => {
  const maya = (await listPeople(tx, contextFor.job(tenantId, "insights.fixtures"))).find((p) => p.name === shared.people.find((x) => x.key === "maya")?.name)?.userId ?? null;
  await tx.execute(sql`insert into insights.settings (tenant_id, today, briefing_for) values (${tenantId}, ${shared.today}, ${maya})
    on conflict (tenant_id) do update set today = excluded.today, briefing_for = coalesce(insights.settings.briefing_for, excluded.briefing_for)`);
  const [{ n }] = await tx.execute(sql`select count(*)::int as n from insights.insight`);
  // Demo cards (what the agents would write) go in beside whatever is there, but never over a live row with the same key.
  const live = new Set((await tx.execute(sql`select key from insights.insight where superseded_at is null and key is not null`)).map((r) => String(r.key)));
  for (const { by, lk: local, sources, ...i } of DEMO_CARDS) {
    if (live.has(i.key!)) continue;
    const ctx = contextFor.job(tenantId, by);
    const worked = i.key!.startsWith("bench:") ? await benchRows(tx, tenantId, shared.today, maya) : i;
    if (worked) await writeInsight(tx, ctx, { ...i, ...worked, scope: null, sources: sources.map(([label, evidenceRef]) => ({ label, evidenceRef })) });
  }
  const lk = shared.entities.find((e) => e.key === "lk")?.id ?? null;
  if (Number(n) === 0) for (const { by, lk: local, sources, ...i } of INSIGHTS)
    await writeInsight(tx, contextFor.job(tenantId, by), { ...i, scope: local ? lk : null, sources: sources.map(([label, evidenceRef]) => ({ label, evidenceRef })) });
  await seedMarket(tx, tenantId);
  await seedNews(tx, tenantId);
};
