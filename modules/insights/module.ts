import { declarePayload, defineModule } from "@amax/core";
import { chatIntents } from "./chat";
import { insightRules } from "./chat-rules";
import { chatSuggestions } from "./chat-suggestions";
import { EVENTS, type InsightDismissed, type InsightRecorded, type RiskDecided, type RisksRetired } from "./contracts";
import { insightsFixtures } from "./fixtures";
import { pinSuggestions } from "./pin-suggestions";
import { mcpTools } from "./mcp";
import { briefingOnPayment, briefingOnRelease } from "./server/refresh";
import { insightsOverview } from "./server/overview";
import { briefingKind } from "./server/agents";
import { marketFindKind } from "./server/market-find";
import { InsightsPage } from "./ui/InsightsPage";
import { schedules, workflows } from "./workflows";

const READ = ["insights:read"];

export default defineModule({
  id: "insights",
  title: "Insights",
  icon: "spark",
  group: "Work",
  order: 50,
  dependsOn: ["hr", "delivery", "time", "presales"],
  integratesWith: ["career", "allocations", "leave", "finance", "it-access", "recruitment", "learning", "reports", "onboarding"],
  // The mock's admin, leadership and PM open Insights; each insight still shows only within the
  // viewer's legal entities, and live figures only what the other modules let them see.
  permissions: ["insights:read", "insights:record", "insights:dismiss", "insights:decide", "insights:admin"],
  grants: { Leadership: [...READ, "insights:record", "insights:dismiss", "insights:decide"], PM: [...READ, "insights:decide"] },
  routes: [{ path: "", title: "Insights", component: InsightsPage }],
  mcpTools,
  overview: insightsOverview as never,
  chatIntents,
  chatSuggestions,
  pinSuggestions,
  chatRules: insightRules,
  // 032: an insight and its sources (which cascade with it) are kept two years from the day they are as of.
  retention: [
    { table: "insights.insight", label: "Insights and their sources", subject: ["recorded_by", "dismissed_by"], fields: ["recorded_by", "dismissed_by", "body", "suggestion"], keep: { data: "the screen's figures for its kind; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["as_of"] }, action: "delete" },
    { table: "insights.decision", label: "Decisions on risk suggestions", subject: ["decided_by"], fields: ["decided_by", "decided_by_name", "note"], keep: { data: "the decision and its suggestion; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["decided_at"] }, action: "delete" },
    { table: "insights.firm", label: "Firms compared in Market position", subject: ["recorded_by"], fields: ["recorded_by"], keep: { data: "the public record; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["recorded_at"] }, action: "delete" },
    { table: "insights.market_page", label: "Approved pages the agent reads", subject: ["recorded_by"], fields: ["recorded_by"], keep: { data: "the public record; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["recorded_at"] }, action: "delete" },
    { table: "insights.article", label: "Public articles", subject: ["recorded_by"], fields: ["recorded_by"], keep: { data: "the public record; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["recorded_at"] }, action: "delete" },
    { table: "insights.review", label: "Public reviews", subject: ["recorded_by"], fields: ["recorded_by"], keep: { data: "the public record; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["recorded_at"] }, action: "delete" },
    { table: "insights.news_item", label: "News the trends are drawn from", subject: ["recorded_by"], fields: ["recorded_by"], keep: { summary: "a public headline summary, not about a person; the whole row is deleted when due", data: "the public record; the whole row is deleted when due" }, class: "personal", period: "P2Y", start: { at: ["recorded_at"] }, action: "delete" },
  ],
  workflows,
  schedules,
  suggestions: [briefingKind, marketFindKind],
  events: {
    emits: Object.values(EVENTS),
    handles: [briefingOnRelease, briefingOnPayment],
    payloads: {
      [EVENTS.recorded]: declarePayload<InsightRecorded>({ insightId: "plain", kind: "plain", sources: "plain", by: "plain" }),
      [EVENTS.dismissed]: declarePayload<InsightDismissed>({ insightId: "plain", kind: "plain", by: "plain" }),
      [EVENTS.retired]: declarePayload<RisksRetired>({ tab: "plain", retired: "plain", by: "plain" }),
      [EVENTS.decided]: declarePayload<RiskDecided>({ insightKey: "plain", decision: "plain", by: "plain" }),
    },
  },
  fixtures: [insightsFixtures],
});
