import type { Tx } from "@amax/db";
import type { ServiceContext } from "@amax/core/server";
import { promotionsBetween } from "@amax/career/contracts";
import { listPeople } from "@amax/hr/contracts";
import { closedDeals } from "@amax/presales/contracts";
import { addDays } from "./days";
import { moduleOn } from "./health-scope";
import { readArticles, readFirms, readReviews } from "./market-store";
import { reviewRating, shareOfVoice, winRate } from "./market-sums";
import type { InsightInput } from "./write";

export type Fact = { key: string; insight: InsightInput | null };

const oneDecimal = (n: number) => Math.round(n * 10) / 10;
const named = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export async function promotionsFact(tx: Tx, ctx: ServiceContext, today: string): Promise<Fact[]> {
  if (!(await moduleOn(tx, "career", "career.history"))) return [{ key: "talent:promotions", insight: null }];
  const promoted = new Set((await promotionsBetween(tx, ctx, { from: `${today.slice(0, 4)}-01-01`, to: today })).map((p) => p.personId)).size;
  const people = (await listPeople(tx, ctx, { on: today, status: ["active"] })).length;
  if (!people) return [{ key: "talent:promotions", insight: null }];
  return [{ key: "talent:promotions", insight: { kind: "talent", key: "talent:promotions", title: "Promoted this year", asOf: today, confidence: "high", data: { count: promoted, share: oneDecimal((promoted / people) * 100) },
    body: `${named(promoted, "person")} promoted from Jan 1 to today, out of ${people} people.`, sources: [{ label: "Grade changes in Career", evidenceRef: "/hr" }] } }];
}

export async function winRateFact(tx: Tx, today: string): Promise<Fact> {
  const year = Number(today.slice(0, 4)), last = `${year - 1}-${today.slice(5) === "02-29" ? "02-28" : today.slice(5)}`;
  const now = winRate(await closedDeals(tx, { from: `${year}-01-01`, to: today }));
  const before = winRate(await closedDeals(tx, { from: `${year - 1}-01-01`, to: last }));
  if (now.rate === null) return { key: "market:win-rate", insight: null };
  return { key: "market:win-rate", insight: { kind: "market", key: "market:win-rate", title: "Win rate", asOf: today, confidence: now.won + now.lost >= 5 ? "high" : "medium",
    data: { winRate: now.rate, won: now.won, lost: now.lost, delta: before.rate === null ? null : now.rate - before.rate }, body: `${now.won} of ${now.won + now.lost} closed deals won this year.`, sources: [{ label: "Closed deals in Presales", evidenceRef: "/presales" }] } };
}

export async function positionFact(tx: Tx, today: string): Promise<Fact> {
  const [articles, reviews, firms] = [await readArticles(tx), await readReviews(tx), await readFirms(tx)];
  const voice = shareOfVoice(articles, firms, today), stars = reviewRating(reviews);
  const sources = [...voice.counted.map((a) => ({ label: `${a.site}: ${a.title}`, evidenceRef: a.url })), ...stars.counted.map((r) => ({ label: `${r.site}: ${r.title}`, evidenceRef: r.url }))].slice(0, 12);
  if (!sources.length) return { key: "market:position", insight: null };
  return { key: "market:position", insight: { kind: "market", key: "market:position", title: "How buyers see you", asOf: today, confidence: voice.counted.length >= 10 ? "medium" : "low", sources,
    body: `${voice.ours} of ${voice.total} mentions in ${voice.counted.length} articles by others; ${stars.count} reviews counted.`,
    data: { shareOfVoice: voice.share, rank: voice.rank, hasUs: firms.some((f) => f.isUs), firms: voice.firms, mentions: voice.ours, totalMentions: voice.total, articles: voice.counted.length, rating: stars.rating, reviews: stars.count,
      counted: [...voice.counted, ...stars.counted].map((c) => ({ title: c.title, site: c.site, url: c.url })).slice(0, 40), left: [...voice.left, ...stars.left].slice(0, 40), since: addDays(today, -365) } } };
}

export const factsOf = async (tx: Tx, ctx: ServiceContext, today: string): Promise<Fact[]> => [...(await promotionsFact(tx, ctx, today)), await winRateFact(tx, today), await positionFact(tx, today)];
