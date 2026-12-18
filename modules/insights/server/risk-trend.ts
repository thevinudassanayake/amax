import { trendOf } from "./risk-delivery";
import type { InsightInput } from "./write";

export const withTrend = (row: InsightInput | null, before: number | null): InsightInput | null =>
  row && typeof row.data?.percent === "number" ? { ...row, data: { ...row.data, trend: trendOf(before, row.data.percent) } } : row;
