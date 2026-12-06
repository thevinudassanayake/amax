import type { EventHandlerDef } from "@amax/core";
import { EVENTS as DELIVERY, type ReleaseDeployed } from "@amax/delivery/contracts";
import { EVENTS as FINANCE } from "@amax/finance/contracts";
import { startWorkflow } from "@amax/workflows";
import { JOBS } from "../contracts";

const thisHour = () => new Date().toISOString().slice(0, 13);

const refreshOn = (id: string, event: string, counts: (payload: Record<string, unknown>) => boolean): EventHandlerDef => ({
  id, event,
  async handle({ tx, tenantId, event: e }) {
    if (!counts(e.payload)) return;
    await startWorkflow(tenantId, JOBS.briefing, {}, { tx, key: `${JOBS.briefing}:refresh:${thisHour()}`, startedBy: "insights" });
  },
});

const reachedProduction = (p: Record<string, unknown>) => {
  const r = p as ReleaseDeployed;
  return (r.released && r.status === "deployed") || r.status === "rolled-back";
};

export const briefingOnRelease = refreshOn("insights.briefing-on-release", DELIVERY.releaseDeployed, reachedProduction);
export const briefingOnPayment = refreshOn("insights.briefing-on-payment", FINANCE.paymentRecorded, () => true);
