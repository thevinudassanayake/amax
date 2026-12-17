import { sql } from "drizzle-orm";
import { z } from "zod";
import { defineService } from "@amax/core/server";
import { MAX_NEWS_SAVED, saveNews } from "./news";
import { by } from "./read";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const NewsInput = z.object({
  feed: z.string().min(1).max(200), url: z.string().regex(/^https:\/\/\S+$/), title: z.string().min(1).max(300), summary: z.string().max(600), publishedOn: day, fictional: z.boolean().optional(),
});

export const recordNews = defineService({
  name: "insights.news.record", action: "insights:record", resource: "insights.news_item", input: z.object({ items: z.array(NewsInput).max(MAX_NEWS_SAVED) }),
  async run(tx, a, ctx) {
    await saveNews(tx, ctx.tenantId, by(ctx), a.items);
    return { result: { received: a.items.length }, resourceId: ctx.tenantId, after: { items: a.items.length } };
  },
});

export const retireCards = defineService({
  name: "insights.card.retire", action: "insights:record", resource: "insights.insight",
  input: z.object({ prefix: z.enum(["research:", "bench:"]), kept: z.array(z.string()).max(500) }),
  async run(tx, a, ctx) {
    const keep = a.kept.length ? sql`and key not in (${sql.join(a.kept.map((k) => sql`${k}`), sql`, `)})` : sql``;
    const rows = await tx.execute(sql`update insights.insight set superseded_at = now() where key like ${`${a.prefix}%`} and superseded_at is null ${keep} returning id`);
    return { result: { retired: rows.length }, resourceId: ctx.tenantId, after: { prefix: a.prefix, retired: rows.length } };
  },
});
