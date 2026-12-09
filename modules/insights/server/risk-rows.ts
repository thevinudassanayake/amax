import { sql } from "drizzle-orm";
import { withTenant, type Db } from "@amax/db";
import { contextFor } from "@amax/core/server";
import { host } from "@amax/agents/run";
import { listContractRefs, type ContractRef } from "@amax/finance/contracts";
import type { ProjectRef, ProjectReviews, ProjectSchedule } from "@amax/delivery/contracts";
import { JOBS } from "../contracts";
import { can, type Viewer } from "@amax/auth";
import { moduleOn } from "./health-scope";
import { commercialRisk } from "./risk-commercial";
import { deliveryRisk } from "./risk-delivery";
import { withAdvice } from "./risk-advice";
import { projectRisk } from "./risk-people";
import { withTrend } from "./risk-trend";
import { recordInsight, type InsightInput } from "./write";

export type Rows = { saved: string[]; unknown: string[] };

export const asJob = (tenantId: string, p?: ProjectRef) => contextFor.job(tenantId, JOBS.riskScan, p?.managerUserId ? `user:${p.managerUserId}` : undefined);

async function save(tenantId: string, p: ProjectRef, row: InsightInput | null) {
  if (!row) return [];
  await recordInsight(asJob(tenantId, p), withAdvice(row));
  return [row.key!];
}

async function earlier(db: Db, tenantId: string, key: string, today: string, field?: string) {
  const has = field ? sql`and jsonb_exists(data, ${field})` : sql``;
  const [r] = await withTenant(db, tenantId, (tx) => tx.execute(sql`select data->>'percent' as percent from insights.insight where key = ${key} and as_of < ${today}::date ${has} order by as_of desc, recorded_at desc limit 1`));
  return r?.percent == null ? null : Number(r.percent);
}

export async function deliveryRows(db: Db, tenantId: string, projects: ProjectRef[], today: string, schedules: ProjectSchedule[], reviews: ProjectReviews[] = []): Promise<Rows> {
  const out: Rows = { saved: [], unknown: [] };
  for (const p of projects) {
    const sched = schedules.find((x) => x.id === p.id);
    if (!sched) { out.unknown.push(`risk:delivery:${p.key}`); continue; }
    if (sched) out.saved.push(...(await save(tenantId, p, deliveryRisk(p, sched, today, await earlier(db, tenantId, `risk:delivery:${p.key}`, today), reviews.find((r) => r.projectId === p.id)))));
  }
  return out;
}

export async function commercialRows(db: Db, tenantId: string, projects: ProjectRef[], today: string, schedules: ProjectSchedule[]): Promise<Rows | null> {
  if (!(await withTenant(db, tenantId, (tx) => moduleOn(tx, "finance", "finance.contract")))) return null;
  const out: Rows = { saved: [], unknown: [] }, byManager = new Map<string, { reader: Viewer | null; contracts: ContractRef[] }>();
  for (const p of projects) {
    if (!byManager.has(p.managerUserId!)) { const reader = await host().viewerFor(tenantId, p.managerUserId!); byManager.set(p.managerUserId!, { reader, contracts: reader ? await withTenant(db, tenantId, (tx) => listContractRefs(tx, reader)) : [] }); }
    const { reader, contracts } = byManager.get(p.managerUserId!)!;
    if (!reader || !can(reader, "finance:read", { legalEntityId: p.legalEntityId })) { out.unknown.push(`risk:commercial:${p.key}`); continue; }
    const row = commercialRisk(p, contracts.filter((c) => c.projectId === p.id), today, schedules.find((x) => x.id === p.id));
    out.saved.push(...(await save(tenantId, p, withTrend(row, await earlier(db, tenantId, `risk:commercial:${p.key}`, today, "elapsed")))));
  }
  return out;
}

export async function peopleRows(db: Db, tenantId: string, projects: ProjectRef[], today: string, schedules: ProjectSchedule[]): Promise<Rows> {
  const out: Rows = { saved: [], unknown: [] };
  for (const p of projects) {
    const v = await host().viewerFor(tenantId, p.managerUserId!);
    if (!v) { out.unknown.push(`risk:people:${p.key}`); continue; }
    const sched = schedules.find((x) => x.id === p.id);
    if (!sched) { out.unknown.push(`risk:people:${p.key}`); continue; }
    const goLive = sched.goLiveDate;
    const row = await withTenant(db, tenantId, (tx) => projectRisk(tx, v, p, today, goLive));
    out.saved.push(...(await save(tenantId, p, withTrend(row, await earlier(db, tenantId, `risk:people:${p.key}`, today)))));
  }
  return out;
}
