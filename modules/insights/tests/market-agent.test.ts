import { sql } from "drizzle-orm";
import "./dns";
import { beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { writeFacts } from "../server/facts-job";
import { FIND_KIND } from "../server/market-find";
import { searchMarket } from "../server/market-agent";
import { sharedDb, T } from "./db";

const step = { recordToolCall: () => undefined, recordCost: () => undefined };
const PAGE = "https://news.example.test/search-page";
const text = `<html><body><p>Cloud firms: Lumen Labs and Zeta Corp lead. <a href="/search-page/story-1">Story one</a></p></body></html>`;
const pages = async () => ({ ok: true, text: async () => text });
const find = (id: string, url: string, firms: string[]) => ({ toolCalls: [{ type: "tool_use" as const, id, name: "propose_suggestion", input: { kind: FIND_KIND, target: { type: "insights.market", id, label: id }, title: id, confidence: 0.9,
  proposed: { type: "article", url, title: `Story ${id}`, publishedOn: "2026-10-12", firms, writer: "other" } } }] });

describe.skipIf(!hasDb)("212 the agent searches the approved pages (Postgres)", () => {
  const use = sharedDb();
  beforeAll(async () => {
    const db = use();
    await db.t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true) on conflict do nothing`;
    await db.call("maya", "approve_market_page", { name: "Search page", url: PAGE, fictional: true }, "Admin");
  }, 240_000);

  it("AC15 the agent is given the page text; a link that is not on the pages and a firm outside the list are dropped; a failing AI still gives the position", async () => {
    const db = use();
    const provider = fakeProvider([find("good-one", `${PAGE}/story-1`, ["Lumen Labs", "Zeta Corp"]), find("bad-link", "https://elsewhere.example.test/x", ["Lumen Labs"]), find("bad-firm", PAGE, ["Zeta Corp"]), { text: "Done." }].map((r) => () => r));
    configureAi({ provider, db: db.app, model: "claude-haiku-5-5" });
    expect((await searchMarket(T, step, pages)).summary).toBe("1 new from 5 approved pages");
    expect(JSON.stringify(provider.calls[0].messages[0])).toContain("Zeta Corp");
    const [saved] = await db.q(sql`select url, firms, writer from insights.article where url = ${`${PAGE}/story-1`}`);
    expect([saved.firms, saved.writer]).toEqual([["Lumen Labs"], "other"]);
    expect((await db.q(sql`select 1 from insights.article where url like 'https://elsewhere%'`)).length).toBe(0);
    expect(provider.calls[0].messages[0]).toBeDefined();
    configureAi({ provider: fakeProvider([() => { throw new Error("rejected key"); }]), db: db.app, model: "claude-haiku-5-5" });
    const out = await writeFacts(T, step, pages);
    expect(out.summary).toMatch(/^3 of 3 figures written/);
    expect((await db.q(sql`select 1 from insights.insight where key = 'market:position' and superseded_at is null`)).length).toBe(1);
  }, 240_000);

  it.each([
    ["the agent call fails", () => { throw new Error("rejected key"); }, /could not read.*nothing saved/],
    ["the agent finds nothing", () => ({ text: "Done." }), /^0 new from/],
  ])("AC16 when %s nothing is stored, and the page itself is never stored as an article", async (_name, reply, summary) => {
    const db = use();
    configureAi({ provider: fakeProvider([reply as never]), db: db.app, model: "claude-haiku-5-5" });
    const before = (await db.q(sql`select 1 from insights.article`)).length;
    expect((await searchMarket(T, step, pages)).summary).toMatch(summary);
    expect((await db.q(sql`select 1 from insights.article`)).length).toBe(before);
  }, 240_000);

  it("AC17 a page that redirects to a private address is not read", async () => {
    const redirect = async () => ({ ok: false, status: 302, headers: { get: () => "http://169.254.169.254/latest" }, text: async () => "" });
    expect((await searchMarket(T, step, redirect)).summary).toMatch(/^No approved page could be read/);
  }, 240_000);
});
