import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { listProjectRefs, recentDeployments, releaseHref } from "@amax/delivery/contracts";
import { milestonesPaidInFull, recentMoney } from "@amax/finance/contracts";
import type { InsightRef } from "../contracts";
import { shortDay, weekOf } from "./days";
import { moduleOn } from "./health-scope";
import { EVIDENCE } from "./write";

export type EventType = "release" | "rollback" | "milestone" | "payment" | "invoice";
export type Evidence = Pick<InsightRef, "title" | "body" | "suggestion" | "sources" | "asOf" | "scope" | "needs" | "confidence"> & { type: EventType };

const linked = (path: string, fallback: string) => (EVIDENCE.test(path) ? path : fallback);
const amount = (value: string, currency: string) => `${Math.round(Number(value)).toLocaleString("en-US")} ${currency}`;

async function milestonesDone(tx: Tx, v: Viewer, from: string, to: string): Promise<Evidence[]> {
  if (!(await moduleOn(tx, "finance", "finance.payment"))) return [];
  const names = new Map((await listProjectRefs(tx)).map((p) => [p.id, p.name]));
  return (await milestonesPaidInFull(tx, v, from, to)).map((m): Evidence => {
    const project = names.get(m.projectId) ?? m.client;
    return {
      type: "milestone",
      title: `Payment milestone completed: ${project}, ${m.label}`,
      body: `${project} milestone "${m.label}" (${amount(m.total, m.currency)}) was paid in full on ${shortDay(m.paidOn)}.`, suggestion: null, confidence: "high", asOf: m.paidOn, scope: m.legalEntityId, needs: "finance:read",
      sources: [{ label: "finance milestones and payments", evidenceRef: `/finance?contract=${m.contractId}` }],
    };
  });
}

export async function recentEvents(tx: Tx, v: Viewer, today: string): Promise<Evidence[]> {
  const { from, to } = weekOf(today);
  const releases = (await recentDeployments(tx, v, from)).filter((d) => d.on <= to).map((d): Evidence => ({
    type: d.status === "rolled-back" ? "rollback" : "release",
    title: d.status === "rolled-back" ? `Rolled back in ${d.environment}: ${d.projectName} ${d.version}` : `Released to production: ${d.projectName} ${d.version}`,
    body: `${d.status === "rolled-back" ? "Rolled back" : "Deployed"} on ${shortDay(d.on)}.`, suggestion: null, confidence: "high", asOf: d.on, scope: d.legalEntityId, needs: null,
    sources: [{ label: "delivery releases", evidenceRef: linked(releaseHref({ projectKey: d.projectKey, version: d.version }), "/delivery") }],
  }));
  const money = (await moduleOn(tx, "finance", "finance.payment")) ? (await recentMoney(tx, v, from)).filter((m) => m.on <= to) : [];
  const finished = await milestonesDone(tx, v, from, to);
  return [...releases, ...finished, ...money.map((m): Evidence => ({
    type: m.kind === "payment" ? "payment" : "invoice",
    title: m.kind === "payment" ? `Payment received from ${m.client}: ${amount(m.amount, m.currency)}` : `Invoice issued to ${m.client}: ${amount(m.amount, m.currency)}`,
    body: `Invoice ${m.number}, ${m.kind === "payment" ? "paid" : "issued"} on ${shortDay(m.on)}.`, suggestion: null, confidence: "high", asOf: m.on, scope: m.legalEntityId, needs: "finance:read",
    sources: [{ label: "finance payments and invoices", evidenceRef: `/finance?contract=${m.contractId}` }],
  }))];
}
