import { sql } from "drizzle-orm";
import type { Tx } from "@amax/db";
import { addDays } from "./days";
import { asDay } from "./read";
import { guardedFetch, type Fetcher } from "./fetch-guard";
import { isFeed, rssLink } from "./rss";
import type { Source } from "./research-sources";

/** One news article, as the trends agent reads it. */
export type NewsItem = { feed: string; url: string; title: string; summary: string; publishedOn: string; fictional?: boolean };
export type SavedNews = NewsItem & { id: number };

/** The trends cover the 7 days up to today: a day 7 days back counts, the day before that does not, and nothing dated after today does. */
export const WINDOW_DAYS = 7;
export const inWindow = (day: string, today: string) => day >= addDays(today, -WINDOW_DAYS) && day <= today;

const plain = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const tag = (item: string, name: string) => plain(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(item)?.[1] ?? "");

/** The articles in an RSS news feed that carry a title, an https link and a date. Items without a date cannot be placed in the week and are left out. */
export function parseNews(source: Pick<Source, "name">, body: string): NewsItem[] {
  return body.split(/<item[\s>]/i).slice(1).flatMap((item) => {
    const link = rssLink(item), title = tag(item, "title"), stamp = Date.parse(tag(item, "pubDate"));
    if (!title || !/^https:\/\/\S+$/.test(link) || Number.isNaN(stamp)) return [];
    return [{ feed: source.name, url: link, title: title.slice(0, 300), summary: tag(item, "description").slice(0, 600), publishedOn: new Date(stamp).toISOString().slice(0, 10) }];
  });
}

const TIMEOUT_MS = 15_000;

export const MAX_NEWS_SAVED = 500;

/** Reads each approved news feed. A feed that cannot be read, or whose page is not a feed, is named in `failed`, apart from one that had no articles. At most 500 articles are kept, the newest; `dropped` counts the rest. */
export async function readNews(sources: Source[], fetcher: Fetcher): Promise<{ items: NewsItem[]; failed: string[]; dropped: number }> {
  const read = await Promise.all(sources.map(async (s) => {
    try {
      const res = await guardedFetch(fetcher, s.url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "amax-market-research" } });
      if (!res.ok) return null;
      const body = await res.text();
      return isFeed(body) ? parseNews(s, body) : null;
    } catch {
      return null;
    }
  }));
  const all = read.flatMap((r) => r ?? []).sort((a, b) => (a.publishedOn < b.publishedOn ? 1 : a.publishedOn > b.publishedOn ? -1 : 0));
  return { items: all.slice(0, MAX_NEWS_SAVED), dropped: Math.max(0, all.length - MAX_NEWS_SAVED), failed: sources.filter((_, i) => read[i] === null).map((s) => s.name) };
}

export const saveNews = async (tx: Tx, tenantId: string, who: string, items: NewsItem[]) => {
  for (const n of items)
    await tx.execute(sql`insert into insights.news_item (tenant_id, feed, url, title, summary, published_on, fictional, recorded_by)
      values (${tenantId}, ${n.feed}, ${n.url}, ${n.title}, ${n.summary}, ${n.publishedOn}, ${n.fictional ?? false}, ${who}) on conflict (tenant_id, url) do nothing`);
};

export const MAX_NEWS = 60;

/** The news dated in the week up to today, newest first, numbered for the agent. */
export async function newsInWindow(tx: Tx, today: string): Promise<SavedNews[]> {
  const rows = await tx.execute(sql`select feed, url, title, summary, published_on, fictional from insights.news_item
    where published_on between ${addDays(today, -WINDOW_DAYS)} and ${today} order by published_on desc, url limit ${MAX_NEWS}`);
  return rows.map((r, id) => ({ id, feed: r.feed as string, url: r.url as string, title: r.title as string, summary: r.summary as string, publishedOn: asDay(r.published_on), fictional: Boolean(r.fictional) }));
}
