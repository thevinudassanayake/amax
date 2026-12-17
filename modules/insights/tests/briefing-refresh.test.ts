import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { createPostgresEngine, setWorkflowEngine, workflowRegistry } from "@amax/workflows/server";
import { briefingOnPayment, briefingOnRelease } from "../server/refresh";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("208 the briefing refreshes on an event (Postgres)", () => {
  const use = sharedDb();

  it("AC4 a production release, a rollback and a payment each start a briefing refresh, at most once an hour, and other deployments start none", async () => {
    const db = use();
    expect(db.modules.find((m) => m.id === "insights")!.events!.handles!.map((h) => h.id)).toEqual(["insights.briefing-on-release", "insights.briefing-on-payment"]);
    const engine = createPostgresEngine({ db: db.app, registry: workflowRegistry(db.modules) });
    setWorkflowEngine(async () => engine);
    const fire = (handler: typeof briefingOnRelease, payload: Record<string, unknown>) => db.tx((tx) => handler.handle({ tx, tenantId: T, event: { id: "e", name: handler.event, payload } }));
    const runs = async () => Number((await db.t.owner`select count(*)::int as n from workflows.run where workflow = 'insights.briefing' and started_by = 'insights'`)[0].n);
    await fire(briefingOnRelease, { released: false, status: "deployed" });
    await fire(briefingOnRelease, { released: false, status: "testing" });
    expect(await runs()).toBe(0);
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(1);
    await fire(briefingOnRelease, { released: false, status: "rolled-back" });
    await fire(briefingOnPayment, { paymentId: "p" });
    expect(await runs()).toBe(1);
    await db.t.owner`update workflows.run set key = 'older' where workflow = 'insights.briefing'`;
    await fire(briefingOnPayment, { paymentId: "p2" });
    expect(await runs()).toBe(2);
    await db.t.owner`update workflows.run set status = 'completed' where workflow = 'insights.briefing' and key like '%:refresh:%'`;
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(3);
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(3);
  }, 180_000);
});
