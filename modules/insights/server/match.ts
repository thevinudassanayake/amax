import { withTenant, type Tx } from "@amax/db";
import { canEver, type Viewer } from "@amax/auth";
import { contextFor, getRuntime } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { monthOutlook, personMonthTotals } from "@amax/allocations/contracts";
import { listEmploymentPeriods, listPeople } from "@amax/hr/contracts";
import { certificationsOf } from "@amax/learning/contracts";
import { createdPerQuarter, listOpportunityRefs, type OpportunityRef } from "@amax/presales/contracts";
import { JOBS, type InsightSource } from "../contracts";
import { dealsNeeding } from "./deal-skills";
import { opportunitySettings } from "./opportunity-settings";
import { marginOf } from "./margin";
import { aiBenchReviewer, bench, type BenchMonth, type BenchReview, type BenchReviewer } from "./match-agent";
import { lineOk } from "./research-agent";
import { monthName, shiftMonth } from "./days";
import { moduleOn } from "./health-scope";
import { settingsOf } from "./read";
import { retireCards } from "./ingest-services";
import { recordInsight, type InsightInput } from "./write";

// The weekly skills-to-opportunity match (026 T3), for the person the briefing is written for: who
// rolls off in each of the next three months (allocations, less their FTE from hr), what they are
// certified in (learning) and the open pipeline (presales), all through contracts and as that person.
// 213: code finds the candidate deals; an agent reviews them (match-agent.ts) and code counts what is kept.
const count = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

/** People whose booking drops from the month before and leaves them under their FTE. */
async function rollingOff(tx: Tx, v: Viewer, month: string) {
  const { rows } = await personMonthTotals(tx, v, { from: `${shiftMonth(month, -1)}-01`, to: `${month}-01` });
  if (!rows.some((r) => r.month === `${month}-01`)) return [];
  const total = (id: string, m: string) => rows.find((r) => r.personId === id && r.month === `${m}-01`)?.percent ?? 0;
  const ids = [...new Set(rows.filter((r) => r.month === `${shiftMonth(month, -1)}-01`).map((r) => r.personId))];
  const periods = await listEmploymentPeriods(tx, v, ids);
  const fte = (id: string) => periods.filter((p) => p.personId === id && p.startsOn <= `${month}-01` && (!p.endsOn || p.endsOn >= `${month}-01`)).at(-1)?.fte ?? 0;
  return ids.filter((id) => fte(id) > 0 && total(id, month) < fte(id) * 100 && total(id, month) < total(id, shiftMonth(month, -1)));
}

/** Everything code found for one month, before anything reviews it. */
export type BenchCandidates = {
  month: string; today: string; free: string[]; names: Map<string, string>; skillsOf: Map<string, string[]>;
  bySkill: [string, number][]; certs: [string, number][]; open: Awaited<ReturnType<typeof listOpportunityRefs>>;
  quarters: number[]; entity: string | null; needing: { deal: OpportunityRef; skills: string[] }[]; settings: Awaited<ReturnType<typeof opportunitySettings>>; seesDeals: boolean;
};

export async function benchCandidates(tx: Tx, v: Viewer, month: string, today: string): Promise<BenchCandidates | null> {
  const free = await rollingOff(tx, v, month);
  if (!free.length) return null;
  const learning = await moduleOn(tx, "learning", "learning.certification");
  const certs = learning ? count((await Promise.all(free.map((id) => certificationsOf(tx, id)))).flat().filter((c) => !c.expiresOn || c.expiresOn >= today).map((c) => c.name)) : [];
  const settings = await opportunitySettings(tx);
  const [outlook] = await monthOutlook(tx, v, [`${month}-01`], new Date(`${today}T12:00:00Z`));
  const skillOf = new Map(outlook.bench.map((b) => [b.personId, b.skill]));
  const skillsOf = new Map<string, string[]>();
  for (const b of outlook.bench) skillsOf.set(b.personId, [...new Set([...(skillsOf.get(b.personId) ?? []), b.skill])]);
  const bySkill = count(free.map((id) => skillOf.get(id) ?? "no skill recorded"));
  const seesDeals = canEver(v, "presales:read");
  const open = seesDeals ? await listOpportunityRefs(tx, { open: true }) : [];
  const quarters = seesDeals ? await createdPerQuarter(tx, today) : [];
  const people = await listPeople(tx, v, { ids: free });
  const fits = new Set(people.map((p) => p.legalEntityId));
  return { month, today, free, names: new Map(people.map((p) => [p.id, p.name])), skillsOf, bySkill, certs, open, quarters, entity: fits.size === 1 ? [...fits][0] : null,
    needing: seesDeals ? dealsNeeding(open, bySkill.map(([k]) => k), settings.terms) : [], settings, seesDeals };
}

/** What the agent is shown for a month: the free people (by number) with their skills, and each candidate deal. */
export function monthFor(c: BenchCandidates): BenchMonth {
  const ids = new Map(c.free.map((id, i) => [id, i + 1]));
  return {
    month: c.month, people: c.free.map((id) => ({ id: ids.get(id)!, skills: c.skillsOf.get(id) ?? [] })),
    deals: c.needing.map(({ deal, skills }) => ({ number: deal.number, client: deal.client, title: deal.title, service: deal.service, stage: deal.stage, skills,
      people: c.free.filter((id) => (c.skillsOf.get(id) ?? []).some((s) => skills.includes(s))).map((id) => ids.get(id)!) })),
  };
}

const NAMED = 8;

export function benchCard(c: BenchCandidates, review: BenchReview | null = null): InsightInput {
  const { dealsShown, marginLimits } = c.settings, ids = new Map(c.free.map((id, i) => [id, i + 1])), byNumber = new Map(c.free.map((id) => [ids.get(id)!, id]));
  const kept = c.needing.filter(({ deal }) => !review?.drop.has(bench(c.month, deal.number)));
  const reasons = new Map(kept.flatMap(({ deal }) => (review?.reasons.has(bench(c.month, deal.number)) ? [[deal.number, review.reasons.get(bench(c.month, deal.number))!] as const] : [])));
  const [latest, before] = [c.quarters.slice(4).reduce((a, b) => a + b, 0), c.quarters.slice(0, 4).reduce((a, b) => a + b, 0)];
  const change = before > 0 ? Math.round(((latest - before) / before) * 100) : 0;
  const demand = !c.quarters.length ? "" : change >= 10 ? `New deals up ${change}% on a year ago` : change <= -10 ? `New deals down ${-change}% on a year ago` : "New deals steady on a year ago";
  const sources: InsightSource[] = [{ label: "allocations", evidenceRef: "/allocations" }, ...(c.certs.length ? [{ label: "certifications in Learning", evidenceRef: "/learning" }] : []), ...(c.open.length || c.quarters.length ? [{ label: "the presales board (internal)", evidenceRef: "/presales" }] : [])];
  const body = [`${c.free.length} free in ${monthName(c.month)} (less planned than the month before): ${c.bySkill.map(([k, n]) => `${n} ${k}`).join(", ")}.`,
    c.certs.length ? `Certified in ${c.certs.slice(0, 3).map(([n, k]) => `${n} (${k})`).join(", ")}.` : "",
    kept.length ? `Open deals that need these skills: ${kept.slice(0, dealsShown).map(({ deal: o, skills: k }) => `${o.client}, ${o.title} (${k.join(", ")})`).join("; ")}.` : ""].filter(Boolean).join(" ");
  const margin = marginOf(kept.map((n) => n.deal), marginLimits, reasons);
  const line = review?.lines.get(c.month);
  const peopleList = c.free.slice(0, NAMED).map((id) => ({ id, name: c.names.get(id) ?? "", skills: c.skillsOf.get(id) ?? [] })).filter((p) => p.name);
  const dealList = kept.map(({ deal, skills }) => {
    const fitting = (review?.fits.get(bench(c.month, deal.number)) ?? c.free.filter((id) => (c.skillsOf.get(id) ?? []).some((s) => skills.includes(s))).map((id) => ids.get(id)!)).flatMap((n) => c.names.get(byNumber.get(n)!) ?? []);
    return { id: deal.id, number: deal.number, title: deal.title, client: deal.client, stage: deal.stage, valueUsd: Number(deal.valueUsd.amount), href: `/presales/o/${deal.number}`, skills, people: fitting.slice(0, NAMED), ...(reasons.has(deal.number) ? { reason: reasons.get(deal.number) } : {}) };
  });
  return { kind: "opportunity", key: `bench:${c.month}`, title: `Bench in ${monthName(c.month)}: match ${c.free.length} to the pipeline`, body, confidence: kept.length ? "medium" : "low", asOf: c.today, scope: c.entity,
    data: { chip: `Bench in ${monthName(c.month, "short")}`, tone: "warn", fit: c.free.length, foot: [`${kept.length} open deal${kept.length === 1 ? " needs" : "s need"} these skills`, `Margin potential: ${margin.word}`, demand].filter(Boolean).join(" · "), action: "Match to pipeline", deals: kept.length,
      ...(line && lineOk(line, [c.free.length, kept.length]) ? { line } : {}), people: peopleList, peopleMore: Math.max(0, c.free.length - peopleList.length), dealList, margin, reviewed: review !== null,
      ...(c.quarters.length ? { spark: c.quarters } : {}) }, sources };
}

/** The card for one month with nothing reviewing it: the word-match candidates as they are. */
export async function benchMatch(tx: Tx, v: Viewer, month: string, today: string): Promise<InsightInput | null> {
  const c = await benchCandidates(tx, v, month, today);
  return c ? benchCard(c) : null;
}

/** `review` is the agent step; the default uses the key for the person the run acts for. A test or a demo seed passes its own. */
export async function matchSkills(tenantId: string, review?: BenchReviewer) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const v = briefingFor ? await host().viewerFor(tenantId, briefingFor) : null;
  if (!v || !(await withTenant(db, tenantId, (tx) => moduleOn(tx, "allocations", "allocations.allocation")))) return { summary: "Skipped: no allocations to match" };
  const found: BenchCandidates[] = [];
  for (const ahead of Array.from({ length: 12 }, (_, i) => i + 1)) {
    const c = await withTenant(db, tenantId, (tx) => benchCandidates(tx, v, shiftMonth(today.slice(0, 7), ahead), today));
    if (c) found.push(c);
  }
  const reviewer = review ?? (briefingFor ? aiBenchReviewer(tenantId, briefingFor) : async () => null);
  const verdict = found.some((c) => c.needing.length) ? await reviewer(found.map(monthFor)).catch(() => null) : null;
  const ctx = contextFor.job(tenantId, JOBS.skillsMatch, `user:${briefingFor}`);
  for (const c of found) await recordInsight(ctx, { ...benchCard(c, verdict), horizon: c.month <= shiftMonth(today.slice(0, 7), 3) ? "90d" : "12m" });
  await retireCards(ctx, { prefix: "bench:", kept: found.map((c) => `bench:${c.month}`) });
  return { summary: found.length ? `${found.length} match${found.length === 1 ? "" : "es"}` : "No one rolls off" };
}
