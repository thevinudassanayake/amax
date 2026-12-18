import { canEver, type Viewer } from "@amax/auth";
import type { InsightRef } from "../contracts";

export const MONEY = "finance:read";
const PEOPLE = "hr:read";

export const seesMoney = (v: Viewer) => canEver(v, MONEY);
export const seesNames = (v: Viewer) => canEver(v, PEOPLE);

const HIDDEN = "Margin potential: hidden";

const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : null);

/** A card as a viewer without Finance read may see it: no margin level, no deal values (213 keeps both on the card). */
export const withoutMoney = (o: InsightRef): InsightRef => {
  const data: Record<string, unknown> = { ...o.data };
  if (typeof data.foot === "string") data.foot = data.foot.replace(/Margin potential: \w+/, HIDDEN);
  if (data.margin && typeof data.margin === "object") data.margin = { word: "hidden", limits: { high: 0, medium: 0 }, deals: [], hidden: true };
  const deals = list(data.dealList);
  if (deals) data.dealList = deals.map(({ valueUsd: _value, ...rest }) => rest);
  return { ...o, data };
};

/** A card as a viewer without People read may see it: how many are free, not who. */
export const withoutNames = (o: InsightRef): InsightRef => {
  if (!("people" in o.data) && !list(o.data.dealList)?.some((d) => "people" in d)) return o;
  const data: Record<string, unknown> = { ...o.data };
  if ("people" in data) { data.people = []; data.peopleMore = 0; }
  const deals = list(data.dealList);
  if (deals) data.dealList = deals.map(({ people: _people, ...rest }) => rest);
  return { ...o, data };
};
