import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("bench counts match allocations (Postgres)", () => {
  const use = sharedDb();

  it("AC8 a month with nothing planned has no Bench card, and every other card counts only people booked the month before", async () => {
    const db = use();
    await matchSkills(T);
    const cards = (await db.call<Insights>("maya", "get_insights", { horizon: "12m" })).opportunities.filter((o) => o.key?.startsWith("bench:"));
    const planned = await db.t.owner`select to_char(month, 'YYYY-MM') as month, count(distinct person_id)::int as people from allocations.allocation group by 1`;
    const last = planned.map((r) => String(r.month)).sort().at(-1)!;
    expect(cards.every((c) => c.key!.slice(6) <= last)).toBe(true);
    for (const c of cards) {
      const [y, m] = c.key!.slice(6).split("-").map(Number);
      const before = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
      expect(Number(c.data.fit)).toBeLessThanOrEqual(Number(planned.find((r) => r.month === before)?.people ?? 0));
    }
  }, 240_000);
});
