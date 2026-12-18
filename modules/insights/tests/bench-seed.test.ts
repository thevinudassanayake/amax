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

  it("the words on the card agree with its lists", async () => {
    const bench = (await use().call<Insights>("maya", "get_insights", {})).opportunities.find((o) => String(o.key).startsWith("bench:"));
    const people = (bench?.data.people as { skills: string[] }[]) ?? [];
    const free = Number(/^(\d+) free/.exec(bench?.body ?? "")?.[1]);
    expect(free).toBeGreaterThan(0);
    expect(people.length + Number(bench?.data.peopleMore)).toBe(free);
    expect(bench?.data.fit).toBe(free);
    expect(people.every((p) => p.skills.length > 0)).toBe(true);
    const counts = /^\d+ free in [^:]+: (.+?)\.(?: |$)/.exec(bench?.body ?? "")?.[1].split(", ") ?? [];
    expect(counts.reduce((n, c) => n + Number(c.split(" ")[0]), 0)).toBe(free);
    const deals = (bench?.data.dealList as { skills: string[]; people: string[] }[]) ?? [];
    expect(String(bench?.data.foot)).toContain(`${deals.length} open deal`);
    expect(deals.every((d) => d.skills.length > 0)).toBe(true);
  }, 120_000);
});
