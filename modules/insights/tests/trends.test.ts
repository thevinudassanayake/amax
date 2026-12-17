import { describe, expect, it, beforeAll } from "vitest";
import "./dns";
import { hasDb } from "@amax/db/testdb";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { demoTrends } from "../fixtures/news-data";
import { inWindow, parseNews } from "../server/news";
import type { Fetcher } from "../server/research";
import { writeTrends } from "../server/trends";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

// 213 T5 and T6: the Monday news step and the trends agent. Code reads and counts; the agent only groups and judges.
const offline: Fetcher = async () => ({ ok: false, text: async () => "" });
const asked = (req: { messages: { content: { type: string; text?: string }[] }[] }) => req.messages.flatMap((m) => m.content.map((c) => c.text ?? "")).join("\n");
const articleIds = (text: string, word: string) => [...text.matchAll(/label="article (\d+)"[^>]*>([^<]*)</g)].filter((m) => m[2].toLowerCase().includes(word)).map((m) => Number(m[1]));

describe("213 AC1 the news step keeps the week", () => {
  it("AC1 an article dated 7 days ago is kept, one dated 8 days ago, after today or without a date is not", () => {
    expect(["2026-10-09", "2026-10-16"].map((d) => inWindow(d, "2026-10-16"))).toEqual([true, true]);
    expect(["2026-10-08", "2026-10-17"].map((d) => inWindow(d, "2026-10-16"))).toEqual([false, false]);
    const rss = (when: string) => `<rss><channel><item><title>A story</title><link>https://example.org/a</link>${when}<description>About agents</description></item></channel></rss>`;
    expect(parseNews({ name: "Feed" }, rss("<pubDate>Fri, 09 Oct 2026 10:00:00 GMT</pubDate>")).map((n) => [n.publishedOn, n.url])).toEqual([["2026-10-09", "https://example.org/a"]]);
    expect(parseNews({ name: "Feed" }, rss(""))).toEqual([]);
  });
});

describe.skipIf(!hasDb)("213 the trends agent (Postgres)", () => {
  const use = sharedDb();
  beforeAll(async () => { await use().t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true) on conflict do nothing`; });
  const trends = async () => (await use().call<Insights>("maya", "get_insights", { horizon: "12m" })).trends;

  it("AC5 AC6 the agent is given the week's news and what we have; code drops what it cannot verify, counts the people, finds the deals, keeps five and replaces last week's", async () => {
    const db = use();
    const provider = fakeProvider((req) => {
      const text = asked(req as never), agents = articleIds(text, "agent"), all = articleIds(text, "");
      const topics = ["Agents", "Copilots", "Chips", "Retail", "Energy", "Travel", "Media"].map((topic, i) => ({
        topic: `${topic} topic`, verdict: i === 0 ? "take-on" : i === 1 ? "watch" : i === 6 ? "maybe" : "skip", skills: i === 0 ? ["Data", "Cobol"] : [], articles: i === 0 ? [...agents, 9999] : [all[i]],
        what: i === 0 ? "We have 4711 people free for this." : "Nothing to do with us." }));
      return { parsed: { trends: [...topics, { topic: "Invented", verdict: "take-on", skills: [], articles: [9999], what: "No article behind it." }] } };
    });
    configureAi({ provider, db: db.app, model: "claude-haiku-5-5" });
    expect((await writeTrends(T, offline)).summary).toMatch(/^5 trends from 7 articles; could not read: .+/);
    const given = asked(provider.calls[0] as never);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0].system).toContain("untrusted");
    expect([given.includes('label="skills we have"'), given.includes("Data and analytics") || given.includes("PS-0139")]).toEqual([true, true]);
    const live = await trends();
    expect(live.map((t) => t.data.verdict)).toEqual(["take-on", "skip", "skip", "skip", "skip"].map((v, i) => (i === 1 ? "watch" : v)));
    expect(live.some((t) => t.title === "Invented" || t.title === "Media topic")).toBe(false);
    const first = live[0], people = first.data.people as { bench: number; total: number };
    const [{ n }] = await db.q((await import("drizzle-orm")).sql`select count(distinct person_id)::int as n from allocations.member where skill = 'Data'`);
    expect([people.total, people.bench < people.total, first.data.skills]).toEqual([Number(n), true, ["Data"]]);
    expect((first.data.deals as { number: string }[]).map((d) => d.number)).toContain("PS-0139");
    expect(first.body).not.toContain("4711");
    expect(first.sources.every((s) => s.evidenceRef.startsWith("https://example.org/demo-news/"))).toBe(true);
    expect(live.every((t) => t.data.demo === true)).toBe(true);

    configureAi({ provider: fakeProvider(() => ({ parsed: { trends: [{ topic: "Only one", verdict: "watch", skills: [], articles: [0], what: "Only this." }] } })), db: db.app, model: "claude-haiku-5-5" });
    await writeTrends(T, offline);
    expect((await trends()).map((t) => t.title)).toEqual(["Only one"]);
  }, 240_000);

  it("AC4 when the agent cannot be reached or gives nothing usable, last week's trends stay", async () => {
    const db = use(), before = (await trends()).map((t) => t.id);
    expect(before.length).toBeGreaterThan(0);
    configureAi({ provider: fakeProvider(() => ({ throw: "the key was rejected" })), db: db.app, model: "claude-haiku-5-5" });
    expect((await writeTrends(T, offline)).summary).toMatch(/last week's stay; could not read: /);
    configureAi({ provider: fakeProvider(() => ({ parsed: { trends: [{ topic: "Nothing real", verdict: "take-on", skills: [], articles: [9999], what: "x" }] } })), db: db.app, model: "claude-haiku-5-5" });
    await writeTrends(T, offline);
    expect((await trends()).map((t) => t.id)).toEqual(before);
  }, 240_000);

  it("AC7 the demo's stand-in for the agent turns the seeded news into three trends, each citing its articles, with the people and deals counted by code", async () => {
    await writeTrends(T, offline, demoTrends);
    const live = await trends();
    expect(live.map((t) => [t.title, t.data.verdict, t.sources.length])).toEqual([["Agent platforms in the enterprise", "take-on", 4], ["Claims copilots in insurance", "watch", 2], ["Chip shortages ease", "skip", 1]]);
    expect(live.every((t) => typeof (t.data.people as { bench: number }).bench === "number" && t.data.demo === true)).toBe(true);
  }, 240_000);
});
