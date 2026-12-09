import { canEver, type Viewer } from "@amax/auth";
import type { InsightRef } from "../contracts";

export const MONEY = "finance:read";

export const seesMoney = (v: Viewer) => canEver(v, MONEY);

const HIDDEN = "Margin potential: hidden";

export const withoutMoney = (o: InsightRef): InsightRef =>
  typeof o.data.foot === "string" ? { ...o, data: { ...o.data, foot: o.data.foot.replace(/Margin potential: \w+/, HIDDEN) } } : o;
