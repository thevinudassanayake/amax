import { sql } from "drizzle-orm";
import { withTenant } from "@amax/db";
import { contextFor, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { monthOutlook } from "@amax/allocations/contracts";
import { canEver } from "@amax/auth";
import { listOpportunityRefs } from "@amax/presales/contracts";
import { JOBS, type InsightSource } from "../contracts";
import { shiftMonth } from "./days";
import { moduleOn } from "./health-scope";
import { asDay, settingsOf } from "./read";
import { itemsOf, mentions, type Source } from "./research-sources";
import { dealsNeeding } from "./deal-skills";
import { marginFoot } from "./margin";
import { opportunitySettings } from "./opportunity-settings";
import { recordInsight, type InsightInput } from "./write";

export type Fetcher = (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<{ ok: boolean; text: () => Promise<string> }>;
type Read = { source: Source; items: string[] };

const HISTORY = 8, TIMEOUT_MS = 15_000;

async function readSource(source: Source, fetcher: Fetcher): Promise<Read | null> {
  try {
    const res = await fetcher(source.url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "amax-market-research" } });
    return res.ok ? { source, items: itemsOf(source, await res.text()) } : null;
  } catch {
    return null;
  }
}

type Fit = { near: number; all: number };

export function cardFor(skill: string, fit: Fit, reads: Read[], before: number[], today: string, terms?: Record<string, string[]>, margin = "Margin potential: Low", deals = 0): InsightInput | null {
  const hits = reads.map((r) => ({ source: r.source, n: mentions(r.items, skill, terms) })).filter((h) => h.n > 0);
  const total = hits.reduce((n, h) => n + h.n, 0), items = reads.reduce((n, r) => n + r.items.length, 0);
  if (!total) return null;
  const last = before.at(-1) ?? 0, change = last > 0 ? Math.round(((total - last) / last) * 100) : null, history = [...before, total].slice(-HISTORY);
  const chip = change === null ? "New this week" : change >= 10 ? `Demand ↑ ${change}%` : change <= -10 ? `Demand ↓ ${-change}%` : "Demand steady";
  const sources: InsightSource[] = hits.map((h) => ({ label: `${h.source.name} (public)`, evidenceRef: h.source.page }));
  const mention = `${total} ${total === 1 ? "mention" : "mentions"}`;
  const words = change === null ? `${mention} in public listings this week` : change >= 10 ? `demand up ${change}% in public listings` : change <= -10 ? `demand down ${-change}% in public listings` : "demand steady in public listings";
  return { kind: "opportunity", key: `research:${skill}`, title: `${skill}: ${words}`,
    body: `${skill} was mentioned in ${total} of ${items} public items read.`, confidence: total >= 5 ? "medium" : "low", asOf: today,
    data: { chip, tone: change !== null && change <= -10 ? "warn" : "good", fit: fit.all, fits: { "90d": fit.near, "12m": fit.all }, foot: `${mention} in public listings this week · ${margin}`, action: "Draft offering", deals, mentions: total, history, ...(history.length > 1 ? { spark: history } : {}) }, sources };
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

export async function researchMarket(tenantId: string, fetcher: Fetcher = fetch as unknown as Fetcher) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const viewer = briefingFor ? await host().viewerFor(tenantId, briefingFor) : null;
  if (!viewer || !(await withTenant(db, tenantId, (tx) => moduleOn(tx, "allocations", "allocations.allocation")))) return { summary: "Skipped: no bench to match" };
  const cfg = await withTenant(db, tenantId, opportunitySettings), SOURCES = cfg.sources;
  const reads = (await Promise.all(SOURCES.map((s) => readSource(s, fetcher)))).filter((r): r is Read => r !== null);
  const failed = SOURCES.filter((s) => !reads.some((r) => r.source === s)).map((s) => s.name);
  const open = canEver(viewer, "presales:read") ? await withTenant(db, tenantId, (tx) => listOpportunityRefs(tx, { open: true })) : [];
  const ctx = contextFor.job(tenantId, JOBS.research, `user:${briefingFor}`);
  let n = 0;
  for (const [skill, fit] of await benchSkills(tenantId, viewer, today)) {
    const [prior] = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->'history' as history, as_of from insights.insight where key = ${`research:${skill}`} and superseded_at is null order by recorded_at desc limit 1`));
    const runs = Array.isArray(prior?.history) ? (prior.history as number[]) : [];
    const needing = dealsNeeding(open, [skill], cfg.terms);
    const card = cardFor(skill, fit, reads, prior && asDay(prior.as_of) === today ? runs.slice(0, -1) : runs, today, cfg.terms, marginFoot(needing.map((d) => d.deal), cfg.marginLimits), needing.length);
    if (card) { await recordInsight(ctx, card); n++; }
  }
  return { summary: `${n} card${n === 1 ? "" : "s"} from ${reads.length} public source${reads.length === 1 ? "" : "s"}${failed.length ? `; skipped: ${failed.join(", ")}` : ""}` };
}
