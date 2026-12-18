import { sql } from "drizzle-orm";
import { z } from "zod";
import { defineSuggestionKind } from "@amax/agents";
import { JOBS } from "../contracts";
import { ArticleInput, insertArticle, insertReview, ReviewInput } from "./market-store";

export const FIND_KIND = "insights.market-find";

export const Found = z.object({
  type: z.enum(["article", "review"]), url: z.string().regex(/^https:\/\/\S+$/), title: z.string().min(1).max(300), publishedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  firms: z.array(z.string().min(1).max(120)).max(30), writer: z.enum(["us", "competitor", "other"]), stars: z.number().int().min(1).max(5).nullish(),
});
export type Found = z.infer<typeof Found>;

export const marketFindKind = defineSuggestionKind<Found, { id: string; type: Found["type"] }>({
  kind: FIND_KIND, title: "Article or review found", permission: "insights:record", proposed: Found, jobs: [JOBS.briefing],
  apply: async (tx, ctx, f) => {
    const site = new URL(f.url).hostname, who = ctx.actor.id;
    const id = f.type === "article"
      ? await insertArticle(tx, ctx.tenantId, who, ArticleInput.parse({ site, url: f.url, title: f.title, publishedOn: f.publishedOn, firms: f.firms, writer: f.writer }))
      : await insertReview(tx, ctx.tenantId, who, ReviewInput.parse({ site, url: f.url, title: f.title, postedOn: f.publishedOn, stars: f.stars, writer: f.writer === "us" ? "us" : "other" }));
    return { applied: { id: id ?? "", type: f.type }, action: `insights.${f.type}.record`, resource: `insights.${f.type}`, resourceId: id ?? f.url, after: { url: f.url } };
  },
  undo: async (tx, _ctx, _f, a) => {
    if (a.id) await tx.execute(a.type === "article" ? sql`delete from insights.article where id = ${a.id}` : sql`delete from insights.review where id = ${a.id}`);
    return { applied: null, action: `insights.${a.type}.remove`, resource: `insights.${a.type}`, resourceId: a.id, after: { removed: true } };
  },
});
