import type { OpportunityRef } from "@amax/presales/contracts";

export type MarginLimits = { high: number; medium: number };
export const MARGIN_LIMITS: MarginLimits = { high: 500_000, medium: 150_000 };

export const marginWord = (usd: number, limits: MarginLimits = MARGIN_LIMITS) => (usd >= limits.high ? "High" : usd >= limits.medium ? "Medium" : "Low");

export const totalUsd = (deals: Pick<OpportunityRef, "valueUsd">[]) => deals.reduce((n, d) => n + Number(d.valueUsd.amount), 0);

export const marginFoot = (deals: Pick<OpportunityRef, "valueUsd">[], limits?: MarginLimits) => `Margin potential: ${marginWord(totalUsd(deals), limits)}`;

/** A deal behind a margin level, as a card keeps it. `valueUsd` is dropped for viewers who may not see money. */
export type MarginDeal = { number: string; title: string; stage: string; valueUsd?: number; href: string; reason?: string };
export type MarginData = { word: string; total?: number; limits: MarginLimits; deals: MarginDeal[]; hidden?: boolean };

export const dealsOf = (deals: Pick<OpportunityRef, "number" | "title" | "stage" | "valueUsd">[], reasons: Map<string, string> = new Map()): MarginDeal[] =>
  deals.map((d) => ({ number: d.number, title: d.title, stage: d.stage, valueUsd: Number(d.valueUsd.amount), href: `/presales/o/${d.number}`, ...(reasons.has(d.number) ? { reason: reasons.get(d.number) } : {}) }));

export const marginOf = (deals: Pick<OpportunityRef, "number" | "title" | "stage" | "valueUsd">[], limits: MarginLimits = MARGIN_LIMITS, reasons?: Map<string, string>): MarginData =>
  ({ word: marginWord(totalUsd(deals), limits), total: totalUsd(deals), limits, deals: dealsOf(deals, reasons) });

const grouped = (n: number) => Math.round(n).toLocaleString("en-US");
export const DEALS_NAMED = 3;

/** AC-9 in words: the level, then Presales in brackets with each deal counted (the first three, then how many more). */
export function marginText(m: MarginData): string {
  if (m.hidden) return "Margin potential: hidden";
  const named = m.deals.slice(0, DEALS_NAMED).map((d) => [d.title, d.number, d.stage, ...(d.valueUsd === undefined ? [] : [`${grouped(d.valueUsd)} USD`])].join(", "));
  const more = m.deals.length - named.length;
  return `${m.word} (Presales: ${named.length ? named.join("; ") + (more > 0 ? ` and ${more} more` : "") : "no open deal needs this skill"})`;
}

/** What the level means, in plain words. */
export const marginMeaning = (m: MarginData) =>
  m.word === "High" ? `High: open deals for this skill add up to ${grouped(m.limits.high)} or more.`
    : m.word === "Medium" ? `Medium: open deals for this skill add up to ${grouped(m.limits.medium)} or more, and under ${grouped(m.limits.high)}.`
      : `Low: open deals for this skill add up to under ${grouped(m.limits.medium)}.`;
