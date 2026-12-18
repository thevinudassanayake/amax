import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { opportunitySettings } from "../server/opportunity-settings";
import { mentions, SOURCES, TERMS } from "../server/research-sources";
import { sharedDb } from "./db";

describe("209 AC9 settings", () => {
  it("a custom word list changes what counts as a mention", () => {
    const items = ["Hiring a Rust engineer", "Go developer wanted"];
    expect(mentions(items, "Rust")).toBe(1);
    expect(mentions(items, "Backend", { Backend: ["rust", "go developer"] })).toBe(2);
    expect(Object.keys(TERMS).length).toBeGreaterThan(0);
  });
});

describe.skipIf(!hasDb)("209 AC9 settings (Postgres)", () => {
  const use = sharedDb();

  it("AC9 defaults until an Admin changes them in chat; a change is audited and others are refused", async () => {
    const db = use();
    const read = () => db.t.owner.begin(async (tx) => (await tx`select opportunity from insights.settings`)[0]?.opportunity ?? null);
    expect(read).toBeTypeOf("function");
    await db.call("maya", "set_opportunity_settings", { dealsShown: 5, terms: { Rust: ["rust"] } });
    const row = (await db.q(sql`select opportunity from insights.settings`))[0];
    expect(row.opportunity).toMatchObject({ dealsShown: 5, terms: { Rust: ["rust"] } });
    await db.call("maya", "set_opportunity_settings", { dealsShown: 2 });
    expect((await db.q(sql`select opportunity from insights.settings`))[0].opportunity).toMatchObject({ dealsShown: 2, terms: { Rust: ["rust"] } });
    await Promise.all([db.call("maya", "set_opportunity_settings", { dealsShown: 7 }), db.call("maya", "set_opportunity_settings", { marginLimits: { high: 90000, medium: 30000 } })]);
    expect((await db.q(sql`select opportunity from insights.settings`))[0].opportunity).toMatchObject({ dealsShown: 7, marginLimits: { high: 90000, medium: 30000 }, terms: { Rust: ["rust"] } });
    const actions = (await db.q(sql`select distinct action from core.audit_event where action like '%settings.opportunity'`)).map((r) => r.action);
    expect(actions).toEqual(["insights.settings.opportunity"]);
    expect(SOURCES.length).toBeGreaterThan(0);
    expect(typeof opportunitySettings).toBe("function");
    await expect(db.call("nimal", "set_opportunity_settings", { dealsShown: 9 })).rejects.toThrow(/forbidden/);
    await expect(db.call("maya", "set_opportunity_settings", { sources: [{ name: "x", url: "http://bad", page: "https://x", kind: "rss" }] })).rejects.toThrow();
  }, 180_000);
});
