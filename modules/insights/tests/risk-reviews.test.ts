import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { deliveryRisk } from "../server/risk-delivery";
import { scanRisks } from "../server/risk";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const p = { id: "p1", key: "FLT", name: "Fleet Tracker", client: "Acme", billing: "t&m", managerUserId: "u1", managerName: "Maya", legalEntityId: null };
const sched = { id: "p1", key: "FLT", goLiveDate: "2026-10-23", sprintStart: "2026-10-12", sprintDone: 5, tasksLeft: 31 };

describe("210 AC3 skipped reviews", () => {
  it("AC3 each skipped review adds to the delivery risk, up to a limit, and the reason names them", () => {
    const none = deliveryRisk(p, sched, "2026-10-16", null)!, some = deliveryRisk(p, sched, "2026-10-16", null, { held: 5, skipped: 2 })!;
    expect(Number(some.data!.percent) - Number(none.data!.percent)).toBe(10);
    expect(some.body).toContain("2 of 5 reviews skipped.");
    expect(some.sources!.map((s) => s.label)).toContain("project reviews");
    expect(deliveryRisk(p, sched, "2026-10-16", null, { held: 9, skipped: 9 })!.data!.percent).toBe(87);
    expect(none.body).not.toContain("reviews skipped");
  });
});

describe.skipIf(!hasDb)("210 AC3 skipped reviews (Postgres)", () => {
  const use = sharedDb();

  it("AC3 the demo project with skipped reviews says so on its Projects at risk row", async () => {
    const db = use();
    await scanRisks(T);
    const rows = (await db.call<Insights>("maya", "get_insights", {})).risks.filter((r) => r.data.tab === "delivery");
    expect(rows.find((r) => r.title === "Fleet Tracker")?.body).toMatch(/3 of 5 reviews skipped\./);
    expect(rows.find((r) => r.title === "HR Insights")?.body).not.toMatch(/skipped/);
  }, 240_000);
});
