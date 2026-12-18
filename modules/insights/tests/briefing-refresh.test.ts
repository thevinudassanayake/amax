import { describe, expect, it, vi } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { defineWorkflow, step } from "@amax/workflows";
import { createPostgresEngine, setWorkflowEngine, workflowRegistry } from "@amax/workflows/server";
import { JOBS } from "../contracts";
import { briefingOnPayment, briefingOnRelease } from "../server/refresh";
import { sharedDb, T } from "./db";

const until = async (what: string, done: () => boolean) => {
  for (let i = 0; i < 400 && !done(); i++) await new Promise((r) => setTimeout(r, 25));
  if (!done()) throw new Error(`timed out waiting for ${what}`);
};

describe.skipIf(!hasDb)("208 the briefing refreshes on an event (Postgres engine)", () => {
  const use = sharedDb();

  it("AC4 an event starts a refresh and never dedupes against a run the engine has started: one follow-up is queued per started run, however many events follow; other deployments start none", async () => {
    const db = use();
    expect(db.modules.find((m) => m.id === "insights")!.events!.handles!.map((h) => h.id)).toEqual(["insights.briefing-on-release", "insights.briefing-on-payment"]);
    let entered = 0, mode: "block" | "retry" = "block", open!: () => void;
    const gate = new Promise<void>((r) => (open = r));
    const registry = workflowRegistry(db.modules);
    registry.workflows.set(JOBS.briefing, defineWorkflow({
      name: JOBS.briefing,
      run: async () => step("write", async () => {
        entered++;
        if (mode === "retry") throw new Error("try again later");
        await gate;
        return { summary: "written" };
      }, { retry: { maxAttempts: 3, initialInterval: "1h" } }),
    }));
    const engine = createPostgresEngine({ db: db.app, registry });
    setWorkflowEngine(async () => engine);
    const fire = async (handler: typeof briefingOnRelease, payload: Record<string, unknown>) => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-16T10:30:00Z") });
      try { await db.tx((tx) => handler.handle({ tx, tenantId: T, event: { id: "e", name: handler.event, payload } })); } finally { vi.useRealTimers(); }
    };
    const burst = async (n: number) => { for (let i = 0; i < n; i++) await fire(briefingOnPayment, { paymentId: `p${i}` }); };
    const runs = async () => Number((await db.t.owner`select count(*)::int as n from workflows.run where workflow = 'insights.briefing' and started_by = 'insights'`)[0].n);
    const states = async () => (await db.t.owner`select status, lease is not null as claimed from workflows.run where workflow = 'insights.briefing' and started_by = 'insights' order by key`).map((r) => `${r.status}${r.claimed ? "+claimed" : ""}`);

    await fire(briefingOnRelease, { released: false, status: "deployed" });
    await fire(briefingOnRelease, { released: false, status: "testing" });
    expect(await runs()).toBe(0);

    await fire(briefingOnRelease, { released: true, status: "deployed" });
    await fire(briefingOnRelease, { released: false, status: "rolled-back" });
    await burst(2);
    expect(await runs()).toBe(1);
    expect(await states()).toEqual(["running"]);

    const first = engine.tick();
    await until("the first run to start its step", () => entered === 1);
    expect(await states()).toEqual(["running+claimed"]);
    await burst(5);
    expect(await runs()).toBe(2);
    await burst(3);
    expect(await runs()).toBe(2);

    const second = engine.tick();
    await until("the follow-up to start its step", () => entered === 2);
    expect(await states()).toEqual(["running+claimed", "running+claimed"]);
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(3);
    await burst(4);
    expect(await runs()).toBe(3);

    open();
    await Promise.all([first, second]);
    expect(await states()).toEqual(["completed", "completed", "running"]);
    await engine.tick();
    expect(await states()).toEqual(["completed", "completed", "completed"]);
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(4);

    mode = "retry";
    await engine.tick();
    expect(await states()).toEqual(["completed", "completed", "completed", "running"]);
    const [{ steps }] = await db.t.owner`select count(*)::int as steps from workflows.step s join workflows.run r on r.id = s.run_id where r.key like '%:refresh:%:3'`;
    expect(Number(steps)).toBe(1);
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    expect(await runs()).toBe(5);
    await burst(3);
    expect(await runs()).toBe(5);

    await db.t.owner`update workflows.run set status = 'completed' where workflow = 'insights.briefing' and started_by = 'insights'`;
    await fire(briefingOnRelease, { released: true, status: "deployed" });
    await burst(2);
    expect(await runs()).toBe(6);
    await db.t.owner`update workflows.run set launched_at = now() where workflow = 'insights.briefing' and started_by = 'insights' and status = 'running'`;
    await burst(3);
    expect(await runs()).toBe(7);
    await burst(3);
    expect(await runs()).toBe(7);
  }, 180_000);
});
