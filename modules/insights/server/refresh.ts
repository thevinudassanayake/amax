import { sql } from "drizzle-orm";
import type { EventHandlerDef } from "@amax/core";
import { EVENTS as DELIVERY, type ReleaseDeployed } from "@amax/delivery/contracts";
import { EVENTS as FINANCE } from "@amax/finance/contracts";
import { startWorkflow } from "@amax/workflows";
import { JOBS } from "../contracts";

const thisHour = () => new Date().toISOString().slice(0, 13);

/** An event dedupes only against a run that has not started reading; otherwise it queues one run, keyed by how many runs the hour already holds. */
const refreshOn = (id: string, event: string, counts: (payload: Record<string, unknown>) => boolean): EventHandlerDef => ({
  id, event,
  async handle({ tx, tenantId, event: e }) {
    if (!counts(e.payload)) return;
    const prefix = `${JOBS.briefing}:refresh:${thisHour()}`;
    const [{ total, waiting }] = await tx.execute(sql`select count(*)::int as total, count(*) filter (where status = 'running' and lease is null and launched_at is null and not exists (select 1 from workflows.step s where s.run_id = r.id))::int as waiting
      from workflows.run r where workflow = ${JOBS.briefing} and key like ${`${prefix}:%`}`);
    if (waiting) return;
    await startWorkflow(tenantId, JOBS.briefing, { refresh: true }, { tx, key: `${prefix}:${total}`, startedBy: "insights" });
  },
});

const reachedProduction = (p: Record<string, unknown>) => {
  const r = p as ReleaseDeployed;
  return (r.released && r.status === "deployed") || r.status === "rolled-back";
};

export const briefingOnRelease = refreshOn("insights.briefing-on-release", DELIVERY.releaseDeployed, reachedProduction);
export const briefingOnPayment = refreshOn("insights.briefing-on-payment", FINANCE.paymentRecorded, () => true);
