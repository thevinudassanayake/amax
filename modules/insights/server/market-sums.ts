import { addDays } from "./days";

export type Writer = "us" | "competitor" | "other";
export type Article = { id: string; title: string; site: string; url: string; publishedOn: string; firms: string[]; writer: Writer };
export type Review = { id: string; title: string; site: string; url: string; postedOn: string; stars: number | null; writer: "us" | "other" };
export type Left = { title: string; url: string; why: string };

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

export function shareOfVoice(articles: Article[], firms: { name: string; isUs: boolean }[], today: string) {
  const since = addDays(today, -365), mentions = new Map(firms.map((f) => [f.name, 0])), counted: Article[] = [], left: Left[] = [];
  for (const a of articles) {
    const why = a.writer !== "other" ? (a.writer === "us" ? "we wrote it" : "a competitor wrote it on its own site") : a.publishedOn < since || a.publishedOn > today ? "older than 12 months" : null;
    if (why) { left.push({ title: a.title, url: a.url, why }); continue; }
    counted.push(a);
    for (const name of new Set(a.firms)) if (mentions.has(name)) mentions.set(name, (mentions.get(name) ?? 0) + 1);
  }
  const total = [...mentions.values()].reduce((n, x) => n + x, 0), us = firms.find((f) => f.isUs), ours = us ? (mentions.get(us.name) ?? 0) : 0;
  const rank = ours > 0 ? 1 + [...mentions.values()].filter((n) => n > ours).length : null;
  return { share: total ? oneDecimal((ours / total) * 100) : null, ours, total, rank, firms: firms.length, counted, left };
}

export function reviewRating(reviews: Review[]) {
  const counted: Review[] = [], left: Left[] = [];
  for (const r of reviews) {
    const why = r.writer === "us" ? "we wrote it" : r.stars === null ? "no stars" : null;
    if (why) left.push({ title: r.title, url: r.url, why }); else counted.push(r);
  }
  const stars = counted.reduce((n, r) => n + (r.stars ?? 0), 0);
  return { rating: counted.length ? oneDecimal(stars / counted.length) : null, count: counted.length, counted, left };
}

export function winRate(closed: { stage: "won" | "lost" }[]) {
  const won = closed.filter((d) => d.stage === "won").length;
  return { won, lost: closed.length - won, rate: closed.length ? Math.round((won / closed.length) * 100) : null };
}
