import type { ProjectRef, ProjectSchedule } from "@amax/delivery/contracts";
import { KIND_LABELS, type ContractRef } from "@amax/finance/contracts";
import { gap, sum } from "./risk-days";
import type { InsightInput } from "./write";

const elapsedOf = (s: ProjectSchedule | undefined, today: string) => {
  if (!s?.sprintStart || !s.goLiveDate || gap(s.sprintStart, s.goLiveDate) <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((gap(s.sprintStart, today) / gap(s.sprintStart, s.goLiveDate)) * 100)));
};

export function commercialRisk(p: ProjectRef, contracts: ContractRef[], today: string, sched?: ProjectSchedule): InsightInput | null {
  const first = contracts[0];
  if (!first) return null;
  const same = contracts.filter((c) => c.currency === first.currency);
  const value = sum(same.map((c) => Number(c.value)));
  if (!(value > 0)) return null;
  const invoiced = Math.min(100, Math.max(0, Math.round((sum(same.map((c) => Number(c.invoiced))) / value) * 100))), left = 100 - invoiced, elapsed = elapsedOf(sched, today);
  return {
    kind: "risk", key: `risk:commercial:${p.key}`, title: p.name, body: `${invoiced}% invoiced. ${left}% still to invoice.${same.length < contracts.length ? ` (${first.currency} contracts only)` : ""}`, confidence: "high", asOf: today,
    scope: p.legalEntityId, needs: "finance:read",
    data: { tab: "commercial", projectId: p.id, partial: same.length < contracts.length, ...(elapsed === null ? {} : { percent: Math.min(95, Math.max(0, elapsed - invoiced)), elapsed }), invoiced, left, kind: KIND_LABELS[first.kind], due: KIND_LABELS[first.kind], action: "Ask amax", project: p.key },
    sources: [{ label: "the contract and invoices in Finance", evidenceRef: "/finance" }],
  };
}
