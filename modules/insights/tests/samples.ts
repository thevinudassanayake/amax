import type { Tx } from "@amax/db";
import { contextFor } from "@amax/core/server";
import { writeInsight, type InsightInput } from "../server/write";
import { T } from "./db";

// Sample cards for tests that check sources, scope and the board pack. They are written here, in the
// tests, through the same writer the agents use; the demo data no longer types them in (209 AC-14).
const LK = "11111111-1111-4111-8111-1111111111a1";
const S = (label: string, evidenceRef: string) => ({ label, evidenceRef });
const trend = (rank: number, verdict: string, title: string, confidence: "high" | "medium" | "low", asOf: string, horizon: "90d" | "12m" = "90d"): InsightInput =>
  ({ kind: "trend", key: `trend:${title}`, title, body: "Sample.", confidence, asOf, horizon, rank, data: { verdict }, sources: [S("the presales board", "/presales")] });

export const SAMPLES: (InsightInput & { by: string })[] = [
  { by: "insights.briefing", kind: "briefing", title: "Fleet Tracker is drifting", body: "Velocity is down.", suggestion: "a scope call", confidence: "high", asOf: "2026-10-12", rank: 1, data: { signals: 1 }, scope: LK,
    sources: [S("sprint data", "/delivery/p/FLT"), S("pipeline run", "/delivery/p/FLT"), S("meeting logs in amax", "/delivery/p/FLT")] },
  { by: "insights.briefing", kind: "briefing", title: "You're ahead on agentic AI", body: "Demand is up.", confidence: "medium", asOf: "2026-10-12", rank: 2, data: { signals: 1 },
    sources: [S("the skills matrix", "/learning"), S("RFP debriefs in amax", "/presales"), S("public reviews", "https://reviews.example/lumen-labs")] },
  { by: "insights.briefing", kind: "briefing", title: "Bench risk in January", body: "Six people roll off.", confidence: "medium", asOf: "2026-10-12", rank: 3, data: { signals: 1 },
    sources: [S("allocations", "/allocations"), S("the presales board", "/presales")] },
  { by: "insights.skills-match", kind: "talent", key: "talent:promotions", title: "Promoted this year", body: "23 people were promoted.", confidence: "high", asOf: "2026-10-12", data: { count: 23, share: 13 }, sources: [S("review outcomes", "/keyflow")] },
  { by: "insights.market", kind: "market", key: "market:position", title: "How buyers see you", body: "Sample.", confidence: "medium", asOf: "2026-10-12", data: { shareOfVoice: 4.2, rank: 7, firms: 22, rating: 4.8, reviews: 31, peers: [] }, sources: [S("the presales board", "/presales")] },
  { by: "insights.market", kind: "market", key: "market:win-rate", title: "Win rate", body: "Sample.", confidence: "high", asOf: "2026-10-16", data: { winRate: 38, delta: 6 }, sources: [S("closed deals", "/presales")] },
  { by: "insights.market", ...trend(1, "take-on", "Agent platforms in the enterprise", "medium", "2026-10-12") },
  { by: "insights.market", ...trend(2, "take-on", "Payday Super in Australia", "high", "2026-10-09") },
  { by: "insights.market", ...trend(3, "watch", "Price pressure on staff augmentation", "medium", "2026-10-12") },
  { by: "insights.market", ...trend(4, "skip", "Low-code app factories", "low", "2026-09-30") },
  { by: "insights.market", ...trend(5, "watch", "Sovereign AI hosting", "low", "2026-10-12", "12m") },
];

/** Writes the sample cards the way the agent jobs do (no events), through the test database. */
export async function writeSamples(db: { tx: <R>(fn: (tx: Tx) => Promise<R>) => Promise<R> }) {
  await db.tx(async (tx) => { for (const { by, ...i } of SAMPLES) await writeInsight(tx, contextFor.job(T, by), i); });
}
