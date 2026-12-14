import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { sharedDb } from "./db";

describe.skipIf(!hasDb)("212 articles and reviews are written through MCP tools (Postgres)", () => {
  const use = sharedDb();

  it("AC5 record_article and record_review save a record with who recorded it, and one the agent isn't allowed is refused", async () => {
    const db = use();
    await db.call("maya", "record_article", { site: "Example News", url: "https://news.example.test/a/new", title: "A new article", publishedOn: "2026-10-10", firms: ["Lumen Labs"], writer: "other", fictional: true }, "Leadership");
    await db.call("maya", "record_review", { site: "ClientVoice", url: "https://clientvoice.example.test/r/new", title: "A new review", postedOn: "2026-10-11", stars: 4, writer: "other", fictional: true }, "Leadership");
    const [a] = await db.q(sql`select recorded_by from insights.article where url = 'https://news.example.test/a/new'`);
    expect(a.recorded_by).toMatch(/^user:/);
    expect((await db.q(sql`select stars from insights.review where url = 'https://clientvoice.example.test/r/new'`))[0].stars).toBe(4);
    await expect(db.call("maya", "record_article", { site: "x", url: "http://not-https.test/a", title: "t", publishedOn: "2026-10-10", firms: [], writer: "other" }, "Leadership")).rejects.toThrow();
    await expect(db.call("nimal", "record_review", { site: "x", url: "https://x.test/r", title: "t", postedOn: "2026-10-10", stars: 5, writer: "other" })).rejects.toThrow(/forbidden/);
  }, 240_000);
});
