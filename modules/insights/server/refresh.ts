import { sql } from "drizzle-orm";
import type { EventHandlerDef } from "@amax/core";
import { EVENTS as DELIVERY, type ReleaseDeployed } from "@amax/delivery/contracts";
import { EVENTS as FINANCE } from "@amax/finance/contracts";
import { startWorkflow } from "@amax/workflows";
import { JOBS } from "../contracts";

const thisHour = () => new Date().toISOString().slice(0, 13);
const FINISHED = ["completed", "failed", "cancelled"];

const refreshOn = (id: string, event: string, counts: (payload: Record<string, unknown>) => boolean): EventHandlerDef => ({
  id, event,
  async handle({ tx, tenantId, event: e }) {
    if (!counts(e.payload)) return;
    const prefix = `${JOBS.briefing}:refresh:${thisHour()}`;
    const finished = sql.join(FINISHED.map((f) => sql`${f}`), sql`, `);
    const [{ done, active }] = await tx.execute(sql`select count(*) filter (where status in (${finished}))::int as done, count(*) filter (where status not in (${finished}))::int as active
      from workflows.run where workflow = ${JOBS.briefing} and key like ${`${prefix}:%`}`);
    await startWorkflow(tenantId, JOBS.briefing, {}, { tx, key: active ? `${prefix}:next:${done}` : `${prefix}:${done}`, startedBy: "insights" });
  },
});

const reachedProduction = (p: Record<string, unknown>) => {
  const r = p as ReleaseDeployed;
  return (r.released && r.status === "deployed") || r.status === "rolled-back";
};

export const briefingOnRelease = refreshOn("insights.briefing-on-release", DELIVERY.releaseDeployed, reachedProduction);
export const briefingOnPayment = refreshOn("insights.briefing-on-payment", FINANCE.paymentRecorded, () => true);
