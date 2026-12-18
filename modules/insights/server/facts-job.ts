import { withTenant } from "@amax/db";
import { contextFor, getRuntime } from "@amax/core/server";
import type { StepContext } from "@amax/workflows";
import { JOBS } from "../contracts";
import { searchMarket } from "./market-agent";
import { factsOf } from "./market-facts";
import { settingsOf } from "./read";
import type { Fetcher } from "./research";
import { recordInsight, retireInsights } from "./write";

type Step = Pick<StepContext, "recordToolCall" | "recordCost">;

export async function writeFacts(tenantId: string, step: Step, fetcher?: Fetcher, search = true) {
  const db = getRuntime().db;
  const { today, briefingFor } = await withTenant(db, tenantId, settingsOf);
  const searched = !search ? { summary: "the market search runs on the daily schedule" } : await searchMarket(tenantId, step, fetcher).catch(() => ({ summary: "The search failed; the saved records are used" }));
  const ctx = contextFor.job(tenantId, JOBS.briefing, briefingFor ? `user:${briefingFor}` : undefined);
  const facts = await withTenant(db, tenantId, (tx) => factsOf(tx, ctx, today)).catch(() => []);
  for (const f of facts) await (f.insight ? recordInsight(ctx, f.insight) : retireInsights(ctx, { keys: [f.key] }));
  return { summary: `${facts.filter((f) => f.insight).length} of 3 figures written; ${searched.summary}` };
}
