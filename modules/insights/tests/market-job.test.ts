import { sql } from "drizzle-orm";
import "./dns";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { writeFacts } from "../server/facts-job";
import type { Insights } from "../server/views";
import { sharedDb } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };
const offline = async () => ({ ok: false, text: async () => "" });
const live = async (db: ReturnType<ReturnType<typeof sharedDb>>, key: string) => (await db.q(sql`select data from insights.insight where key = ${key} and superseded_at is null`)).map((r) => r.data as Record<string, number>);

describe.skipIf(!hasDb)("212 the daily job writes the figures by code (Postgres)", () => {
  const use = sharedDb();

  it("AC2 each run replaces the promotions copy: 3 people promoted this year, the 2022 and 2024 ones not counted", async () => {
    const db = use();
    await writeFacts((await db.q(sql`select id from core.tenant`))[0].id as string, step, offline);
    await writeFacts((await db.q(sql`select id from core.tenant`))[0].id as string, step, offline);
    const copies = await live(db, "talent:promotions");
    expect(copies.length).toBe(1);
    expect(copies[0].count).toBe(3);
    const view = await db.call<Insights>("maya", "get_insights", {});
    expect([view.talent.promoted?.data.count, view.talent.promoted?.sources.length, view.talent.promoted?.asOf]).toEqual([3, 1, "2026-10-16"]);
  }, 240_000);

  it("AC8 each run replaces market:win-rate and market:position, and a run whose AI call fails still writes them", async () => {
    const db = use();
    expect((await live(db, "market:win-rate")).length).toBe(1);
    const [pos] = await live(db, "market:position");
    expect([(await live(db, "market:position")).length, pos.reviews, typeof pos.shareOfVoice]).toEqual([1, 9, "number"]);
    const view = await db.call<Insights>("maya", "get_insights", {});
    expect(view.market.position?.sources.length).toBeGreaterThan(0);
    expect([view.market.position?.confidence, view.market.win?.asOf]).toEqual([expect.stringMatching(/high|medium|low/), "2026-10-16"]);
  }, 120_000);

  it.each([[true, "a firm is marked as us"], [false, "no firm is marked as us"]])("the position records hasUs=%s when %s", async (has) => {
    const db = use();
    const tenant = (await db.q(sql`select id from core.tenant`))[0].id as string;
    if (!has) await db.t.owner`update insights.firm set is_us = false`;
    await writeFacts(tenant, step, offline);
    const [pos] = await live(db, "market:position");
    expect(pos.hasUs).toBe(has);
    if (!has) expect(pos.rank).toBeNull();
  }, 120_000);

  it("AC9 the demo holds 30 fictional articles and 12 fictional reviews, all marked", async () => {
    const db = use();
    const [a] = await db.q(sql`select count(*)::int n, count(*) filter (where fictional)::int f, count(distinct f)::int firms from insights.article, unnest(firms) f`);
    const [r] = await db.q(sql`select count(*)::int n, count(*) filter (where fictional)::int f from insights.review`);
    expect([a.n, a.f === a.n, r.n, r.f === r.n]).toEqual([expect.any(Number), true, 12, true]);
    expect((await db.q(sql`select count(*)::int n from insights.article`))[0].n).toBe(30);
    expect((await db.q(sql`select count(*)::int n from insights.firm`))[0].n).toBe(8);
  }, 120_000);
});
