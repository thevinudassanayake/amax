import { sql } from "drizzle-orm";
import { z } from "zod";
import { withTenant } from "@amax/db";
import { contextFor, defineService, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { monthOutlook, skillHolders } from "@amax/allocations/contracts";
import { canEver } from "@amax/auth";
import { listOpportunityRefs, type OpportunityRef } from "@amax/presales/contracts";
import { JOBS, type InsightSource } from "../contracts";
import { dealSkills } from "./deal-skills";
import { shiftMonth } from "./days";
import { moduleOn } from "./health-scope";
import { MAX_NEWS_SAVED, newsInWindow, readNews } from "./news";
import { recordNews } from "./ingest-services";
import { opportunitySettings } from "./opportunity-settings";
import { settingsOf } from "./read";
import { lineOk } from "./research-agent";
import { matching } from "./research-sources";
import type { Fetcher } from "./fetch-guard";
import { pinnedFetch } from "./pinned-fetch";
import { aiTrends, VERDICTS, type DealFact, type Proposed, type SkillFact, type TrendInput, type TrendReviewer } from "./trend-agent";
import { recordInsight, type InsightInput } from "./write";

/** At most this many trends are kept, Take on first. */
export const MAX_TRENDS = 5, MAX_SOURCES = 12;

type People = { bench: Set<string>; total: Set<string> };
export type Facts = { skills: SkillFact[]; people: Map<string, People>; deals: DealFact[]; open: OpportunityRef[] };

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const slug = (topic: string) => topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "topic";
const rank = (v: string) => VERDICTS.indexOf(v as (typeof VERDICTS)[number]);

/** Retires every live trend row that is not in `kept`, so the page shows only the latest run. */
export const retireTrends = defineService({
  name: "insights.trend.retire", action: "insights:record", resource: "insights.insight",
  input: z.object({ kept: z.array(z.string()).max(50) }),
  async run(tx, a, ctx) {
    const keep = a.kept.length ? sql`and key not in (${sql.join(a.kept.map((k) => sql`${k}`), sql`, `)})` : sql``;
    const rows = await tx.execute(sql`update insights.insight set superseded_at = now() where kind = 'trend' and superseded_at is null ${keep} returning id`);
    return { result: { retired: rows.length }, resourceId: ctx.tenantId, after: { retired: rows.length }, events: [] };
  },
});

/** What we have, counted by code: for each skill, the people free in the next 6 months (this month and the five after; in the demo everyone is booked to December, so a shorter window shows nobody) and the people we have; and the open deals with the skills their text names. */
export async function factsFor(tenantId: string, viewer: Parameters<typeof monthOutlook>[1], today: string, terms: Record<string, string[]>): Promise<Facts> {
  const db = getRuntime().db, names = Object.keys(terms);
  const bench = new Map<string, Set<string>>(), total = new Map<string, Set<string>>();
  let counted = false;
  if (await withTenant(db, tenantId, (tx) => moduleOn(tx, "allocations", "allocations.allocation"))) {
    counted = true;
    const months = Array.from({ length: 6 }, (_, i) => `${shiftMonth(today.slice(0, 7), i)}-01`);
    for (const m of await withTenant(db, tenantId, (tx) => monthOutlook(tx, viewer, months, new Date(`${today}T12:00:00Z`))))
      for (const b of m.bench) bench.set(b.skill, (bench.get(b.skill) ?? new Set<string>()).add(b.personId));
    for (const h of await withTenant(db, tenantId, (tx) => skillHolders(tx))) total.set(h.skill, (total.get(h.skill) ?? new Set<string>()).add(h.personId));
  }
  const open = canEver(viewer, "presales:read") ? await withTenant(db, tenantId, (tx) => listOpportunityRefs(tx, { open: true })) : [];
  const people = new Map(names.map((s) => [s, { bench: bench.get(s) ?? new Set<string>(), total: total.get(s) ?? new Set<string>() }] as const));
  return {
    skills: names.map((s) => ({ skill: s, bench: counted ? people.get(s)!.bench.size : null, total: counted ? people.get(s)!.total.size : null })), people, open,
    deals: open.map((d) => ({ number: d.number, title: d.title, service: d.service, skills: dealSkills(d, terms) })),
  };
}

/** One saved trend row: the agent's words, with every number and link put there by code. */
export function trendRow(p: Proposed, input: TrendInput, facts: Facts, counted: boolean, today: string): InsightInput {
  const used = [...new Set(p.articles)].flatMap((id) => input.articles.filter((a) => a.id === id));
  const bench = new Set<string>(), total = new Set<string>();
  for (const s of p.skills) { for (const x of facts.people.get(s)?.bench ?? []) bench.add(x); for (const x of facts.people.get(s)?.total ?? []) total.add(x); }
  const deals = facts.deals.filter((d) => d.skills.some((s) => p.skills.includes(s))).map(({ number, title }) => ({ number, title }));
  const numbers = [bench.size, total.size, deals.length];
  const body = p.what && lineOk(p.what, numbers) ? p.what : `${plural(used.length, "article")} this week are about ${p.topic.toLowerCase()}.`;
  const sources: InsightSource[] = used.slice(0, MAX_SOURCES).map((a) => ({ label: `${a.feed}: ${a.title}`.slice(0, 300), evidenceRef: a.url }));
  return { kind: "trend", key: `trend:${slug(p.topic)}`, title: p.topic.slice(0, 200), body: body.slice(0, 2000), confidence: used.length >= 3 ? "medium" : "low", asOf: today, rank: 0,
    data: { verdict: p.verdict, ...(counted ? { people: { bench: bench.size, total: total.size } } : {}), deals, articles: used.length, skills: p.skills,
      ...(used.every((a) => a.fictional) ? { demo: true } : {}) }, sources };
}

/**
 * The Monday trends step (213 T5, T6). Code reads the approved news feeds and keeps the week; the agent groups
 * and judges it; code counts our people and finds the deals, checks every article, saves up to five trends and
 * replaces last week's. When the agent cannot be reached, or returns nothing usable, last week's trends stay.
 */
export async function writeTrends(tenantId: string, fetcher: Fetcher = pinnedFetch, review?: TrendReviewer) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const viewer = briefingFor ? await host().viewerFor(tenantId, briefingFor) : null;
  if (!viewer || !briefingFor) return { summary: "Skipped: no one to write the trends for" };
  const cfg = await withTenant(db, tenantId, opportunitySettings);
  const ctx = contextFor.job(tenantId, JOBS.research, `user:${briefingFor}`);
  const { items: fresh, failed, dropped } = await readNews(cfg.sources.filter((s) => s.type === "news"), fetcher);
  const unread = `${failed.length ? `; could not read: ${failed.join(", ")}` : ""}${dropped ? `; ${dropped} older articles over the limit of ${MAX_NEWS_SAVED} left out` : ""}`;
  await recordNews(ctx, { items: fresh });
  const articles = await withTenant(db, tenantId, (tx) => newsInWindow(tx, today));
  if (!articles.length) return { summary: `${failed.length ? "The news feeds could not be read" : "No news in the last 7 days"}${unread}; last week's trends stay` };

  const facts = await factsFor(tenantId, viewer, today, cfg.terms);
  const named = new Set(articles.flatMap((a) => facts.skills.filter(({ skill }) => matching([`${a.title} ${a.summary}`], skill, cfg.terms).length).map(({ skill }) => skill)));
  const input: TrendInput = { articles, skills: facts.skills.filter((s) => named.has(s.skill) || (s.bench ?? 0) > 0), deals: facts.deals };
  const proposed = await (review ?? aiTrends(tenantId, briefingFor))(input).catch(() => null);
  if (!proposed?.length) return { summary: `${plural(articles.length, "article")} read; the agent gave no usable trends, so last week's stay${unread}` };

  const counted = facts.skills.some((s) => s.total !== null);
  const rows = [...new Map(proposed.map((p) => [slug(p.topic), p])).values()]
    .sort((a, b) => rank(a.verdict) - rank(b.verdict) || b.articles.length - a.articles.length).slice(0, MAX_TRENDS)
    .map((p, i) => ({ ...trendRow(p, input, facts, counted, today), rank: i + 1 }));
  for (const r of rows) await recordInsight(ctx, r);
  await retireTrends(ctx, { kept: rows.map((r) => r.key!) });
  return { summary: `${plural(rows.length, "trend")} from ${plural(articles.length, "article")}${unread}` };
}
