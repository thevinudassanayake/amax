import { withTenant } from "@amax/db";
import { contextFor, getRuntime } from "@amax/core/server";
import type { StepContext } from "@amax/workflows";
import { JOBS } from "../contracts";
import { searchMarket } from "./market-agent";
import { writePosition, writePromotions, writeWinRate } from "./market-facts";
import { settingsOf } from "./read";
import type { Fetcher } from "./research";

type Step = Pick<StepContext, "recordToolCall" | "recordCost">;

export async function writeFacts(tenantId: string, step: Step, fetcher?: Fetcher) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const searched = await searchMarket(tenantId, step, fetcher).catch(() => ({ summary: "The search failed; the saved records are used" }));
  const ctx = contextFor.job(tenantId, JOBS.briefing, briefingFor ? `user:${briefingFor}` : undefined);
  const wrote = await withTenant(db, tenantId, async (tx) => [await writePromotions(tx, ctx, today), await writeWinRate(tx, ctx, today), await writePosition(tx, ctx, today)]);
  return { summary: `${wrote.filter(Boolean).length} of 3 figures written; ${searched.summary}` };
}
