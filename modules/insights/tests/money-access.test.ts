import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import { withoutMoney } from "../server/money";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe("210 AC4 money lines", () => {
  it("AC4 the margin word is replaced by 'hidden' and nothing else on the card changes", () => {
    const card = { id: "1", kind: "opportunity", title: "t", body: "b", data: { foot: "2 open deals need these skills · Margin potential: High · New deals steady", fit: 3 }, sources: [] } as never;
    expect(withoutMoney(card).data).toEqual({ foot: "2 open deals need these skills · Margin potential: hidden · New deals steady", fit: 3 });
  });
});

describe.skipIf(!hasDb)("210 AC4 AC5 money access (Postgres)", () => {
  const use = sharedDb();

  it("AC4 AC5 Finance, Leadership and Admin see margin and deal values; a PM view sees the card with the money hidden", async () => {
    const db = use();
    await matchSkills(T);
    const foot = (r: Insights) => r.opportunities.filter((o) => o.key?.startsWith("bench:")).map((o) => String(o.data.foot));
    for (const who of ["sarah", "sahan"]) {
      const r = await db.call<Insights>(who, "get_insights", { horizon: "12m" });
      expect(foot(r).length).toBeGreaterThan(0);
      expect(foot(r).every((f) => /Margin potential: (High|Medium|Low)/.test(f))).toBe(true);
      expect(r.market.pipeline?.value.open).not.toBeNull();
    }
    const pm = await db.call<Insights>("sahan", "get_insights", { horizon: "12m" }, "PM");
    expect(foot(pm).every((f) => f.includes("Margin potential: hidden"))).toBe(true);
    expect(pm.market.pipeline?.value.open).toBeNull();
    expect(pm.market.pipeline?.value.count).toBeGreaterThan(0);
  }, 240_000);
});
