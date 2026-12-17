import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { createPostgresEngine, setWorkflowEngine, workflowRegistry } from "@amax/workflows/server";
import { briefingOnPayment, briefingOnRelease } from "../server/refresh";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("208 the briefing refreshes on an event (Postgres)", () => {
  const use = sharedDb();

  it("AC4 an event starts a refresh; an event never dedupes against a run that has started reading: one follow-up is queued per started run, however many events follow; other deployments start none", async () => {
    const db = use();
    expect(db.modules.find((m) => m.id === "insights")!.events!.handles!.map((h) => h.id)).toEqual(["insights.briefing-on-release", "insights.briefing-on-payment"]);
    const engine = createPostgresEngine({ db: db.app, registry: workflowRegistry(db.modules) });
    setWorkflowEngine(async () => engine);
    const fire = (handler: typeof briefingOnRelease, payload: Record<string, unknown>) => db.tx((tx) => handler.handle({ tx, tenantId: T, event: { id: "e", name: handler.event, payload } }));
    const runs = async () => Number((await db.t.owner`select count(*)::int as n from workflows.run where workflow = 'insights.briefing' and started_by = 'insights'`)[0].n);
    await fire(briefingOnRelease, { released: false, status: "deployed" });
    await fire(briefingOnRelease, { released: false, status: "testing" });
    expect(await runs()).toBe(0);
    const started = () => db.t.owner`update workflows.run set lease = gen_random_uuid() where workflow = 'insights.briefing' and key like '%:refresh:%' and status = 'running'`;
    const burst = async (n: number) => { for (let i = 0; i < n; i++) await fire(briefingOnPayment, { paymentId: `p${i}` }); };
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(1);
    await fire(briefingOnRelease, { released: false, status: "rolled-back" });
    await burst(2);
    expect(await runs()).toBe(1);
    await started();
    await burst(5);
    expect(await runs()).toBe(2);
    await burst(3);
    expect(await runs()).toBe(2);
    await started();
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(3);
    await burst(4);
    expect(await runs()).toBe(3);
    await db.t.owner`update workflows.run set status = 'completed' where workflow = 'insights.briefing' and key like '%:refresh:%'`;
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(4);
  }, 180_000);
});
