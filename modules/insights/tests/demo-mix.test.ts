import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { scanRisks } from "../server/risk";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("209 AC2 demo mix (Postgres)", () => {
  const use = sharedDb();

  it("AC2 the Delivery and People tabs each show a Medium or High row worked out from demo facts (Commercial is left out: Maya's demo view has no Commercial row at 30% or more), and Delivery shows both levels", async () => {
    const db = use();
    await scanRisks(T);
    const risks = (await db.call<Insights>("maya", "get_insights", {})).risks;
    const shown = (tab: string) => risks.filter((r) => r.data.tab === tab && Number(r.data.percent) >= 30).map((r) => Number(r.data.percent));
    for (const tab of ["delivery", "people"]) expect(shown(tab).length, `${tab} has a row at Medium or High`).toBeGreaterThan(0);
    expect(shown("delivery").some((x) => x >= 60) && shown("delivery").some((x) => x < 60)).toBe(true);
    expect(risks.every((r) => r.data.percent != null)).toBe(true);
  }, 240_000);
});
