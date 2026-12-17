import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { contextFor, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { monthOutlook } from "@amax/allocations/contracts";
import { canEver } from "@amax/auth";
import { listOpportunityRefs, type OpportunityRef } from "@amax/presales/contracts";
import { JOBS, type InsightSource } from "../contracts";
import { shiftMonth } from "./days";
import { moduleOn } from "./health-scope";
import { asDay, settingsOf } from "./read";
import { itemRefs, itemsOf, matching, type Item, type ItemType, type Source } from "./research-sources";
import { dealsNeeding } from "./deal-skills";
import { marginOf, type MarginData } from "./margin";
import { opportunitySettings } from "./opportunity-settings";
import { aiReviewer, dealKey, lineOk, type DealCandidate, type ItemCandidate, type Review, type Reviewer } from "./research-agent";
import { guardedFetch, type Fetcher } from "./fetch-guard";
import { pinnedFetch } from "./pinned-fetch";
import { retireCards } from "./ingest-services";
import { recordInsight, type InsightInput } from "./write";

export type { Fetcher };
type Read = { source: Source; items: string[]; refs: Item[] };

const HISTORY = 8, TIMEOUT_MS = 15_000;
/** Candidates the agent reviews per skill; the rest are kept as they are, unreviewed. Saved items per card. */
export const REVIEWED_PER_SKILL = 12, SAVED_ITEMS = 10;

async function readSource(source: Source, fetcher: Fetcher): Promise<Read | null> {
  try {
    const res = await guardedFetch(fetcher, source.url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "amax-market-research" } });
    if (!res.ok) return null;
    const body = await res.text(), items = itemsOf(source, body);
    return items ? { source, items, refs: itemRefs(source, body) } : null;
  } catch {
    return null;
  }
}

type Fit = { near: number; all: number };

/** One item that names the skill and was kept, with what the card shows of it. */
export type Kept = { title: string; link: string; feed: string; kind: ItemType; reason?: string };
export type Hit = Kept & { source: Source };

export type CardInput = { skill: string; fit: Fit; kept: Hit[]; itemsRead: number; before: number[]; today: string; margin: MarginData; deals: number; line?: string; reviewed: boolean };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function cardFor(i: CardInput): InsightInput | null {
  const total = i.kept.length;
  if (!total) return null;
  const last = i.before.at(-1) ?? 0, change = last > 0 ? Math.round(((total - last) / last) * 100) : null, history = [...i.before, total].slice(-HISTORY);
  const chip = change === null ? "New this week" : change >= 10 ? `Demand ↑ ${change}%` : change <= -10 ? `Demand ↓ ${-change}%` : "Demand steady";
  const feeds = [...new Map(i.kept.map((h) => [h.source.name, h.source])).values()];
  const sources: InsightSource[] = feeds.map((s) => ({ label: `${s.name} (public)`, evidenceRef: s.page }));
  const jobs = i.kept.filter((h) => h.kind === "job").length, news = total - jobs;
  const mention = `${plural(total, "mention")} this week`;
  const words = change === null ? mention : change >= 10 ? `demand up ${change}%` : change <= -10 ? `demand down ${-change}%` : "demand steady";
  const line = i.line && lineOk(i.line, [total, i.fit.all, i.fit.near, jobs, news]) ? i.line : null;
  const saved = i.kept.slice(0, SAVED_ITEMS).map(({ title, link, feed, kind, reason }) => ({ title, link, feed, kind, ...(reason ? { reason } : {}) }));
  return { kind: "opportunity", key: `research:${i.skill}`, title: `${i.skill}: ${words}`,
    body: `${i.skill} was mentioned in ${total} of ${i.itemsRead} public items read.`, confidence: total >= 5 ? "medium" : "low", asOf: i.today,
    data: { chip, tone: change !== null && change <= -10 ? "warn" : "good", fit: i.fit.all, fits: { "90d": i.fit.near, "12m": i.fit.all },
      foot: `${mention}: ${jobs} ${jobs === 1 ? "job" : "jobs"}, ${news} news · Margin potential: ${i.margin.word}`, action: "Draft offering",
      deals: i.deals, ...(line ? { line } : {}), mentions: total, jobs, news, items: saved, itemsMore: Math.max(0, total - saved.length), margin: i.margin, reviewed: i.reviewed, history, ...(history.length > 1 ? { spark: history } : {}) }, sources };
}

async function benchSkills(tenantId: string, viewer: Parameters<typeof monthOutlook>[1], today: string) {
  const months = Array.from({ length: 12 }, (_, i) => i).map((i) => `${shiftMonth(today.slice(0, 7), i)}-01`);
  const outlook = await withTenant(getRuntime().db, tenantId, (tx) => monthOutlook(tx, viewer, months, new Date(`${today}T12:00:00Z`)));
  const people = new Map<string, { near: Set<string>; all: Set<string> }>();
  outlook.forEach((m, i) => m.bench.forEach((b) => {
    const seen = people.get(b.skill) ?? { near: new Set<string>(), all: new Set<string>() };
    seen.all.add(b.personId);
    if (i < 3) seen.near.add(b.personId);
    people.set(b.skill, seen);
  }));
  return [...people].map(([skill, seen]) => [skill, { near: seen.near.size, all: seen.all.size }] as const);
}

type Found = { skill: string; fit: Fit; hits: Hit[]; texts: Map<Hit, string>; deals: { deal: OpportunityRef; skills: string[] }[] };

/** `review` is the agent step; the default reads the key for the person the run acts for. A test or a demo seed passes its own. */
export async function researchMarket(tenantId: string, fetcher: Fetcher = pinnedFetch, review?: Reviewer) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const viewer = briefingFor ? await host().viewerFor(tenantId, briefingFor) : null;
  if (!viewer || !(await withTenant(db, tenantId, (tx) => moduleOn(tx, "allocations", "allocations.allocation")))) return { summary: "Skipped: no bench to match" };
  const cfg = await withTenant(db, tenantId, opportunitySettings), SOURCES = cfg.sources;
  const reads = (await Promise.all(SOURCES.map((s) => readSource(s, fetcher)))).filter((r): r is Read => r !== null);
  const failed = SOURCES.filter((s) => !reads.some((r) => r.source === s)).map((s) => s.name);
  const open = canEver(viewer, "presales:read") ? await withTenant(db, tenantId, (tx) => listOpportunityRefs(tx, { open: true })) : [];
  const ctx = contextFor.job(tenantId, JOBS.research, `user:${briefingFor}`);
  const itemsRead = reads.reduce((n, r) => n + r.items.length, 0);

  // 1. Code finds every candidate, as it always has.
  const found: Found[] = [];
  for (const [skill, fit] of await benchSkills(tenantId, viewer, today)) {
    const texts = new Map<Hit, string>();
    const hits = reads.flatMap((r) => matching(r.items, skill, cfg.terms).map((i): Hit => {
      const hit: Hit = { title: r.refs[i]?.title ?? r.source.name, link: r.refs[i]?.link ?? r.source.page, feed: r.source.name, kind: r.source.type ?? "job", source: r.source };
      texts.set(hit, r.items[i]);
      return hit;
    }));
    if (hits.length) found.push({ skill, fit, hits, texts, deals: dealsNeeding(open, [skill], cfg.terms) });
  }

  // 2. The agent reviews them. Without it (no key, a failed call) every candidate stays, unreviewed.
  let next = 0;
  const sent = new Map<Hit, number>();
  const items: ItemCandidate[] = found.flatMap((f) => f.hits.slice(0, REVIEWED_PER_SKILL).map((h) => {
    const id = next++;
    sent.set(h, id);
    return { id, skill: f.skill, feed: h.feed, type: h.kind, title: h.title, text: f.texts.get(h) ?? "" };
  }));
  const deals: DealCandidate[] = found.flatMap((f) => f.deals.map(({ deal }) => ({ skill: f.skill, number: deal.number, client: deal.client, title: deal.title, service: deal.service, stage: deal.stage })));
  const reviewer = review ?? (briefingFor ? aiReviewer(tenantId, briefingFor) : async () => null);
  const verdict: Review | null = await reviewer({ items, deals }).catch(() => null);

  // 3. Code counts from what is kept.
  const written: string[] = [];
  for (const f of failed.length ? [] : found) {
    const kept = f.hits.filter((h) => !(sent.has(h) && verdict?.drop.has(sent.get(h)!))).map((h) => ({ ...h, ...(verdict && sent.has(h) && verdict.reasons.has(sent.get(h)!) ? { reason: verdict.reasons.get(sent.get(h)!) } : {}) }));
    const needing = f.deals.filter(({ deal }) => !verdict?.dealDrop.has(dealKey(f.skill, deal.number)));
    const reasons = new Map(needing.flatMap(({ deal }) => (verdict?.dealReasons.has(dealKey(f.skill, deal.number)) ? [[deal.number, verdict.dealReasons.get(dealKey(f.skill, deal.number))!] as const] : [])));
    const [prior] = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->'history' as history, as_of from insights.insight where key = ${`research:${f.skill}`} and superseded_at is null order by recorded_at desc limit 1`));
    const runs = Array.isArray(prior?.history) ? (prior.history as number[]) : [];
    const card = cardFor({ skill: f.skill, fit: f.fit, kept, itemsRead, before: prior && asDay(prior.as_of) === today ? runs.slice(0, -1) : runs, today,
      margin: marginOf(needing.map((d) => d.deal), cfg.marginLimits, reasons), deals: needing.length, line: verdict?.lines.get(f.skill), reviewed: verdict !== null });
    if (card) { await recordInsight(ctx, card); written.push(card.key!); }
  }
  if (!failed.length) await retireCards(ctx, { prefix: "research:", kept: written });
  const n = written.length;
  return { summary: `${n} card${n === 1 ? "" : "s"} from ${reads.length} public source${reads.length === 1 ? "" : "s"}${failed.length ? `; skipped: ${failed.join(", ")}; last week's cards and counts stay, no comparison made` : ""}` };
}
