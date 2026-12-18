import { defineService } from "@amax/core/server";
import { ArticleInput, FirmInput, insertArticle, insertFirm, insertPage, insertReview, PageInput, ReviewInput } from "./market-store";
import { by } from "./read";

const RECORD = "insights:record";
const saved = (id: string | undefined, what: string) => { if (!id) throw Object.assign(new Error(`${what} is already recorded`), { code: "conflict" }); return id; };

export const recordArticle = defineService({
  name: "insights.article.record", action: RECORD, resource: "insights.article", input: ArticleInput,
  async run(tx, a, ctx) {
    const id = saved(await insertArticle(tx, ctx.tenantId, by(ctx), a), a.url);
    return { result: { articleId: id }, resourceId: id, after: { url: a.url, firms: a.firms.length, writer: a.writer } };
  },
});

export const recordReview = defineService({
  name: "insights.review.record", action: RECORD, resource: "insights.review", input: ReviewInput,
  async run(tx, r, ctx) {
    const id = saved(await insertReview(tx, ctx.tenantId, by(ctx), r), r.url);
    return { result: { reviewId: id }, resourceId: id, after: { url: r.url, stars: r.stars ?? null, writer: r.writer } };
  },
});

export const addFirm = defineService({
  name: "insights.firm.add", action: RECORD, resource: "insights.firm", input: FirmInput,
  async run(tx, f, ctx) {
    const id = saved(await insertFirm(tx, ctx.tenantId, by(ctx), f), f.name);
    return { result: { name: f.name }, resourceId: id, after: { name: f.name, isUs: f.isUs } };
  },
});

export const approvePage = defineService({
  name: "insights.market-page.approve", action: "insights:admin", resource: "insights.market_page", input: PageInput,
  async run(tx, p, ctx) {
    const id = saved(await insertPage(tx, ctx.tenantId, by(ctx), p), p.url);
    return { result: { url: p.url }, resourceId: id, after: { name: p.name, url: p.url } };
  },
});
