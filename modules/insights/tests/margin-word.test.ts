import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { marginFoot, marginWord } from "../server/margin";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const deal = (usd: string) => ({ valueUsd: { amount: usd, currency: "USD" } });

describe("209 AC13 margin word", () => {
  it("AC13 the word comes from the total value of the matched deals and the limits", () => {
    expect(marginWord(600_000)).toBe("High");
    expect(marginWord(200_000)).toBe("Medium");
    expect(marginWord(10)).toBe("Low");
    expect(marginFoot([deal("100000"), deal("450000")])).toBe("Margin potential: High");
    expect(marginFoot([deal("100000")], { high: 80_000, medium: 50_000 })).toBe("Margin potential: High");
    expect(marginFoot([])).toBe("Margin potential: Low");
  });
});

describe.skipIf(!hasDb)("209 AC13 cards (Postgres)", () => {
  const use = sharedDb();

  it("AC13 every Bench card shows a margin potential word and eight chart points when there are deals", async () => {
    const db = use();
    await matchSkills(T);
    const bench = (await db.call<Insights>("maya", "get_insights", { horizon: "12m" })).opportunities.filter((o) => o.key?.startsWith("bench:"));
    expect(bench.length).toBeGreaterThan(0);
    for (const c of bench) {
      expect(String(c.data.foot)).toMatch(/Margin potential: (High|Medium|Low)/);
      if (c.data.spark) expect(c.data.spark).toHaveLength(8);
    }
  }, 240_000);
});
