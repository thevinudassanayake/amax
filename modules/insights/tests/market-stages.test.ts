import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Insights } from "../server/views";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("212 the open pipeline by stage (Postgres)", () => {
  const use = sharedDb();

  it("AC10 every open stage shows with its chance, deals, value and weighted amount, and the rows add up to the totals", async () => {
    const live = (await use().call<Insights>("maya", "get_insights", {}, "Leadership")).market.pipeline!.value;
    expect(live.stages.map((s) => [s.stage, s.standard])).toEqual([["new-idea", 10], ["lead", 20], ["qualified", 30], ["proposal", 50], ["negotiation", 80]]);
    expect([live.open, live.weighted]).toEqual(["596000.0000", "280800.0000"]);
    expect(live.stages.reduce((n, s) => n + Number(s.value), 0)).toBe(596000);
    expect(live.stages.reduce((n, s) => n + Number(s.weighted), 0)).toBe(280800);
  }, 240_000);

  it("AC11 a deal whose chance differs from its stage's standard is marked set by owner", async () => {
    const stages = (await use().call<Insights>("maya", "get_insights", {}, "Leadership")).market.pipeline!.value.stages;
    const proposal = stages.find((s) => s.stage === "proposal")!;
    expect([proposal.setByOwner, proposal.chance, proposal.deals.map((d) => [d.title, d.chance, d.setByOwner])]).toEqual([true, 60, [["Claims copilot", 60, true]]]);
    expect(stages.filter((s) => s.setByOwner).length).toBe(1);
  }, 120_000);
});
