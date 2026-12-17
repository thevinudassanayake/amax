import { describe, expect, it } from "vitest";
import "./dns";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { monthOutlook } from "@amax/allocations/contracts";
import { researchMarket, type Fetcher } from "../server/research";
import { SOURCES } from "../server/research-sources";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

const title = ".NET React QA engineer data engineer android project manager";
const feed = (n: number) => `<rss><channel>${Array.from({ length: n }, () => `<item><title>${title}</title></item>`).join("")}</channel></rss>`;
const hits = (n: number) => JSON.stringify({ hits: Array.from({ length: n }, () => ({ title })) });
const world = (n: number, down: string[] = []): { fetcher: Fetcher; calls: { url: string; init: Record<string, unknown> }[] } => {
  const calls: { url: string; init: Record<string, unknown> }[] = [];
  const fetcher: Fetcher = async (url, init) => {
    calls.push({ url, init });
    if (down.includes(url)) throw new Error("timed out");
    return { ok: true, text: async () => (url.includes("algolia") ? hits(n) : feed(n)) };
  };
  return { fetcher, calls };
};

describe.skipIf(!hasDb)("208 internet research (Postgres)", () => {
  const use = sharedDb();
  const cards = async () => (await use().call<Insights>("maya", "get_insights", {})).opportunities.filter((o) => o.key?.startsWith("research:"));

  it("AC5 a weekly run records a card per bench skill with the demand against the last run, the runs so far and the people who fit", async () => {
    const db = use();
    const bench = await withTenant(db.app, T, async (tx) => monthOutlook(tx, await db.as("maya"), Array.from({ length: 12 }, (_, i) => `${i < 3 ? "2026" : "2027"}-${String(((i + 9) % 12) + 1).padStart(2, "0")}-01`), new Date("2026-10-16T12:00:00Z")));
    const fit = (skill: string) => new Set(bench.flatMap((m) => m.bench).filter((b) => b.skill === skill).map((b) => b.personId)).size;
    await researchMarket(T, world(2).fetcher);
    const first = await cards();
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((c) => c.data.chip === "New this week" && c.data.fit === fit(c.key!.slice(9)))).toBe(true);
    await researchMarket(T, world(2).fetcher);
    expect((await cards()).map((c) => c.data.history)).toEqual(first.map(() => [6]));
    await db.t.owner`update insights.settings set today = '2026-10-23'`;
    await researchMarket(T, world(4).fetcher);
    const second = await cards();
    expect(second.map((c) => [c.data.chip, c.data.spark])).toEqual(second.map(() => ["Demand ↑ 100%", [6, 12]]));
  }, 240_000);

  it("AC7 the job only reads the public pages, sends nothing from amax, and skips a source that fails and says which", async () => {
    const down = SOURCES[2].url, { fetcher, calls } = world(3, [down]);
    const out = await researchMarket(T, fetcher);
    expect(calls.map((c) => c.url)).toEqual(SOURCES.map((s) => s.url));
    expect(calls.every((c) => Object.keys(c.init).sort().join() === "headers,redirect,signal" && Object.keys(c.init.headers as object).join() === "user-agent")).toBe(true);
    expect(out.summary).toContain(`skipped: ${SOURCES[2].name}`);
  }, 240_000);
});
