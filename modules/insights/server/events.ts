import type { Tx } from "@amax/db";
import type { Viewer } from "@amax/auth";
import { recentDeployments, releaseHref } from "@amax/delivery/contracts";
import { recentMoney } from "@amax/finance/contracts";
import type { InsightRef } from "../contracts";
import { shortDay, weekOf } from "./days";
import { moduleOn } from "./health-scope";
import { EVIDENCE } from "./write";

export type Evidence = Pick<InsightRef, "title" | "body" | "suggestion" | "sources" | "asOf" | "scope" | "needs" | "confidence">;

const linked = (path: string, fallback: string) => (EVIDENCE.test(path) ? path : fallback);
const amount = (value: string, currency: string) => `${Math.round(Number(value)).toLocaleString("en-US")} ${currency}`;

export async function recentEvents(tx: Tx, v: Viewer, today: string): Promise<Evidence[]> {
  const { from, to } = weekOf(today);
  const releases = (await recentDeployments(tx, v, from)).filter((d) => d.on <= to).map((d): Evidence => ({
    title: d.status === "rolled-back" ? `Rolled back in ${d.environment}: ${d.projectName} ${d.version}` : `Released to production: ${d.projectName} ${d.version}`,
    body: `${d.status === "rolled-back" ? "Rolled back" : "Deployed"} on ${shortDay(d.on)}.`, suggestion: null, confidence: "high", asOf: d.on, scope: d.legalEntityId, needs: null,
    sources: [{ label: "delivery releases", evidenceRef: linked(releaseHref({ projectKey: d.projectKey, version: d.version }), "/delivery") }],
  }));
  const money = (await moduleOn(tx, "finance", "finance.payment")) ? (await recentMoney(tx, v, from)).filter((m) => m.on <= to) : [];
  return [...releases, ...money.map((m): Evidence => ({
    title: m.kind === "payment" ? `Payment received from ${m.client}: ${amount(m.amount, m.currency)}` : `Invoice issued to ${m.client}: ${amount(m.amount, m.currency)}`,
    body: `Invoice ${m.number}, ${m.kind === "payment" ? "paid" : "issued"} on ${shortDay(m.on)}.`, suggestion: null, confidence: "high", asOf: m.on, scope: m.legalEntityId, needs: "finance:read",
    sources: [{ label: "finance payments and invoices", evidenceRef: `/finance?contract=${m.contractId}` }],
  }))];
}
