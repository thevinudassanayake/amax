import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@amax/db";
import { asDay } from "./read";
import type { Article, Review } from "./market-sums";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "give the day as YYYY-MM-DD");
const https = z.string().regex(/^https:\/\/\S+$/, "use an https address");

export const ArticleInput = z.object({
  site: z.string().min(1).max(120), url: https, title: z.string().min(1).max(300), publishedOn: day,
  firms: z.array(z.string().min(1).max(120)).max(30).describe("The firms the article names, as in the firm list"),
  writer: z.enum(["us", "competitor", "other"]).describe("Who wrote it: us, a competitor on its own site, or someone else"), fictional: z.boolean().default(false),
});
export const ReviewInput = z.object({
  site: z.string().min(1).max(120), url: https, title: z.string().min(1).max(300), postedOn: day,
  stars: z.number().int().min(1).max(5).nullish(), writer: z.enum(["us", "other"]), fictional: z.boolean().default(false),
});
export const FirmInput = z.object({ name: z.string().min(1).max(120), isUs: z.boolean().default(false), fictional: z.boolean().default(false) });
export const PageInput = z.object({ name: z.string().min(1).max(120), url: https, fictional: z.boolean().default(false) });

export const insertArticle = async (tx: Tx, tenantId: string, who: string, a: z.output<typeof ArticleInput>) =>
  (await tx.execute(sql`insert into insights.article (tenant_id, site, url, title, published_on, firms, writer, fictional, recorded_by)
    values (${tenantId}, ${a.site}, ${a.url}, ${a.title}, ${a.publishedOn}, (select coalesce(array_agg(f), '{}') from jsonb_array_elements_text(${JSON.stringify(a.firms)}::jsonb) f), ${a.writer}, ${a.fictional}, ${who}) on conflict (tenant_id, url) do nothing returning id`))[0]?.id as string | undefined;
export const insertReview = async (tx: Tx, tenantId: string, who: string, r: z.output<typeof ReviewInput>) =>
  (await tx.execute(sql`insert into insights.review (tenant_id, site, url, title, posted_on, stars, writer, fictional, recorded_by)
    values (${tenantId}, ${r.site}, ${r.url}, ${r.title}, ${r.postedOn}, ${r.stars ?? null}, ${r.writer}, ${r.fictional}, ${who}) on conflict (tenant_id, url) do nothing returning id`))[0]?.id as string | undefined;
export const insertFirm = async (tx: Tx, tenantId: string, who: string, f: z.output<typeof FirmInput>) =>
  (await tx.execute(sql`insert into insights.firm (tenant_id, name, is_us, fictional, recorded_by) values (${tenantId}, ${f.name}, ${f.isUs}, ${f.fictional}, ${who}) on conflict (tenant_id, name) do nothing returning id`))[0]?.id as string | undefined;
export const insertPage = async (tx: Tx, tenantId: string, who: string, p: z.output<typeof PageInput>) =>
  (await tx.execute(sql`insert into insights.market_page (tenant_id, name, url, fictional, recorded_by) values (${tenantId}, ${p.name}, ${p.url}, ${p.fictional}, ${who}) on conflict (tenant_id, url) do nothing returning id`))[0]?.id as string | undefined;

export const readFirms = async (tx: Tx) => (await tx.execute(sql`select name, is_us from insights.firm order by is_us desc, name`)).map((r) => ({ name: r.name as string, isUs: Boolean(r.is_us) }));
export const readPages = async (tx: Tx) => (await tx.execute(sql`select name, url from insights.market_page order by name`)).map((r) => ({ name: r.name as string, url: r.url as string }));
export const readArticles = async (tx: Tx): Promise<Article[]> => (await tx.execute(sql`select id, site, url, title, published_on, firms, writer from insights.article order by published_on desc, url`))
  .map((r) => ({ id: r.id as string, site: r.site as string, url: r.url as string, title: r.title as string, publishedOn: asDay(r.published_on), firms: r.firms as string[], writer: r.writer as Article["writer"] }));
export const readReviews = async (tx: Tx): Promise<Review[]> => (await tx.execute(sql`select id, site, url, title, posted_on, stars, writer from insights.review order by posted_on desc, url`))
  .map((r) => ({ id: r.id as string, site: r.site as string, url: r.url as string, title: r.title as string, postedOn: asDay(r.posted_on), stars: r.stars === null ? null : Number(r.stars), writer: r.writer as Review["writer"] }));
