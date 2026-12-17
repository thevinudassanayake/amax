import { describe, expect, it, beforeAll } from "vitest";
import "./dns";
import { hasDb } from "@amax/db/testdb";
import { configureAi } from "@amax/ai";
import { fakeProvider } from "@amax/ai/fake";
import { matchSkills } from "../server/match";
import { researchMarket, type Fetcher } from "../server/research";
import type { Insights } from "../server/views";
import { sharedDb, T } from "./db";

// 213: code finds the candidates, the agent only reviews them, code counts what is kept.
const title = ".NET React QA engineer data engineer android project manager";
const feed = (n: number) => `<rss><channel>${Array.from({ length: n }, (_, i) => `<item><title>${title} ${i}</title><link>https://example.com/post/${i}</link></item>`).join("")}</channel></rss>`;
const hits = (n: number) => JSON.stringify({ hits: Array.from({ length: n }, (_, i) => ({ title, objectID: String(i) })) });
const fetcher: Fetcher = async (url) => ({ ok: true, text: async () => (url.includes("algolia") ? hits(2) : feed(2)) });

const ids = (text: string, label: string) => [...new Set([...text.matchAll(new RegExp(`label="${label} (\\d+)"`, "g"))].map((m) => Number(m[1])))];
const asked = (req: { messages: { content: { type: string; text?: string }[] }[] }) => req.messages.flatMap((m) => m.content.map((c) => c.text ?? "")).join("\n");

describe.skipIf(!hasDb)("213 the agents review what code found (Postgres)", () => {
  const use = sharedDb();
  beforeAll(async () => { await use().t.owner`insert into ai.settings (tenant_id, zdr_confirmed) values (${T}, true) on conflict do nothing`; });
  const cards = async (prefix: string) => (await use().call<Insights>("maya", "get_insights", { horizon: "12m" })).opportunities.filter((o) => o.key?.startsWith(prefix));

  it("AC2 the research agent is given the candidates, cannot add one, and the card counts what it kept", async () => {
    const db = use();
    const provider = fakeProvider((req) => {
      const text = asked(req as never), all = ids(text, "item");
      return { parsed: {
        items: [...all.map((id) => ({ id, keep: id !== 0, reason: id === 0 ? "the word is used in another sense" : "asks for the skill" })), { id: 9999, keep: true, reason: "not a candidate" }],
        deals: [], lines: [{ skill: ".NET", line: "Employers want engineers who ship services" }, { skill: "React", line: "Demand is up 400 percent" }] } };
    });
    configureAi({ provider, db: db.app, model: "claude-haiku-5-5" });
    await researchMarket(T, fetcher);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0].system).toContain("untrusted");
    expect(asked(provider.calls[0] as never)).toContain('label="item 0"');
    const got = await cards("research:");
    expect(got.length).toBeGreaterThan(1);
    expect(got.filter((c) => c.data.mentions === 5)).toHaveLength(1);
    expect(got.every((c) => c.data.reviewed === true && Number(c.data.mentions) <= 6)).toBe(true);
    const saved = got.flatMap((c) => c.data.items as { reason?: string; link: string }[]);
    expect(saved.every((i) => i.reason === "asks for the skill" && i.link.startsWith("https://"))).toBe(true);
    expect(got.find((c) => c.key === "research:.NET")?.data.line).toBe("Employers want engineers who ship services");
    expect(got.find((c) => c.key === "research:React")?.data.line).toBeUndefined();
  }, 240_000);

  it("AC3 the bench agent is given each month's people and deals, cannot add a deal or a person, and the card keeps what it confirmed", async () => {
    const db = use();
    const run = async (keep: boolean) => {
      const provider = fakeProvider((req) => {
        const text = asked(req as never);
        const deals = [...text.matchAll(/label="month (\d{4}-\d{2})"[\s\S]*?<\/data>/g)].flatMap((m) => [...m[0].matchAll(/Deal (PS-\d{4}):/g)].map((d) => ({ month: m[1], number: d[1] })));
        return { parsed: { deals: [...deals.map((d) => ({ ...d, keep, reason: "builds the platform these people know", people: [1, 99] })), { month: "2027-01", number: "PS-9999", keep: true, reason: "not a candidate", people: [] }], lines: [] } };
      });
      configureAi({ provider, db: db.app, model: "claude-haiku-5-5" });
      await matchSkills(T);
      expect(asked(provider.calls[0] as never)).toContain("Skills matched by words");
      return (await cards("bench:2027-01"))[0];
    };
    const kept = await run(true);
    expect([kept.data.deals, (kept.data.dealList as { number: string; reason: string }[]).map((d) => d.reason)]).toEqual([1, ["builds the platform these people know"]]);
    expect((kept.data.dealList as { number: string }[]).some((d) => d.number === "PS-9999")).toBe(false);
    expect((kept.data.people as { name: string }[]).length).toBeGreaterThan(0);
    expect(kept.data.reviewed).toBe(true);
    const dropped = await run(false);
    expect([dropped.data.deals, dropped.data.dealList, (dropped.data.margin as { word: string }).word]).toEqual([0, [], "Low"]);
  }, 240_000);

  it("AC4 when the AI call fails, both jobs still write their cards from the word match, unreviewed, and do not fail", async () => {
    const db = use();
    configureAi({ provider: fakeProvider(() => ({ throw: "the key was rejected" })), db: db.app, model: "claude-haiku-5-5" });
    expect((await researchMarket(T, fetcher)).summary).toMatch(/^\d+ cards? from 3 public sources$/);
    expect((await matchSkills(T)).summary).toMatch(/^\d+ matches?$/);
    const research = await cards("research:"), bench = await cards("bench:2027-01");
    expect(research.every((c) => c.data.reviewed === false && c.data.mentions === 6)).toBe(true);
    expect([bench[0].data.reviewed, bench[0].data.deals]).toEqual([false, 1]);
  }, 240_000);
});
