import { sql } from "drizzle-orm";
import "./dns";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { contextFor } from "@amax/core/server";
import { JOBS } from "../contracts";
import { matchSkills } from "../server/match";
import { researchMarket, type Fetcher } from "../server/research";
import { SOURCES } from "../server/research-sources";
import { recordInsight } from "../server/write";
import { sharedDb, T } from "./db";

const title = ".NET React QA engineer data engineer android project manager";
const feed = (n: number, text = title) => `<rss><channel>${Array.from({ length: n }, () => `<item><title>${text}</title></item>`).join("")}</channel></rss>`;
const hits = (n: number, text = title) => JSON.stringify({ hits: Array.from({ length: n }, () => ({ title: text })) });
const world = (n: number, text?: string, down: string[] = []): Fetcher => async (url) => {
  if (down.includes(url)) return { ok: false, text: async () => "" };
  return { ok: true, text: async () => (url.includes("algolia") ? hits(n, text) : feed(n, text)) };
};

describe.skipIf(!hasDb)("a card is retired when its key is not written again (Postgres)", () => {
  const use = sharedDb();
  const live = async (prefix: string) => (await use().q(sql`select key, data from insights.insight where key like ${`${prefix}%`} and superseded_at is null order by key`));
  const stale = (key: string) => recordInsight(contextFor.job(T, JOBS.skillsMatch), { kind: "opportunity", key, title: "Old card", body: "", confidence: "low", asOf: "2026-10-01", sources: [{ label: "allocations", evidenceRef: "/allocations" }] });

  it("AC18 a skill with no hits this week loses its card, and a failed source keeps the cards and their history as they were", async () => {
    await researchMarket(T, world(2));
    const before = await live("research:");
    expect(before.length).toBeGreaterThan(0);
    expect((await researchMarket(T, world(5))).summary).toMatch(/^\d+ cards? from 3/);
    const kept = await live("research:");
    const partial = await researchMarket(T, world(1, title, [SOURCES[2].url]));
    expect(partial.summary).toContain("no comparison made");
    expect(await live("research:")).toEqual(kept);
    await researchMarket(T, world(2, "nothing relevant"));
    expect(await live("research:")).toEqual([]);
  }, 240_000);

  it("AC19 a bench card for a month nobody rolls off in is retired", async () => {
    await stale("bench:2099-01");
    expect((await live("bench:2099-01")).length).toBe(1);
    await matchSkills(T, async () => null);
    expect((await live("bench:2099-01")).length).toBe(0);
  }, 240_000);
});
