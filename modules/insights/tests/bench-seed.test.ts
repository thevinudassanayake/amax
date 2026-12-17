import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import type { Insights } from "../server/views";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("R3 the seeded Bench card carries ids for every deal and free person (Postgres)", () => {
  const use = sharedDb();
  it("each row can be pinned", async () => {
    const bench = (await use().call<Insights>("maya", "get_insights", {})).opportunities.find((o) => String(o.key).startsWith("bench:"));
    const rows = [...((bench?.data.dealList as { id?: string }[]) ?? []), ...((bench?.data.people as { id?: string }[]) ?? [])];
    expect(bench).toBeDefined();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => typeof r.id === "string")).toBe(true);
  }, 120_000);
});
