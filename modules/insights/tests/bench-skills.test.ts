import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { matchSkills } from "../server/match";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

describe.skipIf(!hasDb)("bench cards by skill (Postgres)", () => {
  const use = sharedDb();

  it("AC6 AC7 each Bench card counts free people by skill in honest words, and no typed card remains", async () => {
    const db = use();
    await matchSkills(T);
    const cards = (await db.call<Insights>("maya", "get_insights", { horizon: "12m" })).opportunities;
    const bench = cards.filter((o) => o.key?.startsWith("bench:"));
    expect(bench.length).toBeGreaterThan(0);
    for (const c of bench) {
      expect(c.body).toMatch(/^\d+ free in \w+ \(less planned than the month before\): \d+ [^,]+/);
      expect(c.body).not.toMatch(/nothing planned/);
      const counts = [...(/before\): (.*?)\.(?: |$)/.exec(c.body)![1]).matchAll(/(\d+) /g)].map((m) => Number(m[1]));
      expect(counts.reduce((a, b) => a + b, 0)).toBe(Number(c.data.fit));
    }
    expect(cards.some((o) => /Fabric|ISO 42001|Agentic modernisation/.test(o.title))).toBe(false);
    expect(cards.every((o) => o.key?.startsWith("bench:") || o.key?.startsWith("research:"))).toBe(true);
  }, 240_000);
});
