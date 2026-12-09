import type { OpportunityRef } from "@amax/presales/contracts";

/** Total open-deal value (USD) at which a skill's margin potential reads High or Medium; below Medium reads Low. Kept in the settings. */
export type MarginLimits = { high: number; medium: number };
export const MARGIN_LIMITS: MarginLimits = { high: 500_000, medium: 150_000 };

export const marginWord = (usd: number, limits: MarginLimits = MARGIN_LIMITS) => (usd >= limits.high ? "High" : usd >= limits.medium ? "Medium" : "Low");

export const totalUsd = (deals: Pick<OpportunityRef, "valueUsd">[]) => deals.reduce((n, d) => n + Number(d.valueUsd.amount), 0);

export const marginFoot = (deals: Pick<OpportunityRef, "valueUsd">[], limits?: MarginLimits) => `Margin potential: ${marginWord(totalUsd(deals), limits)}`;
