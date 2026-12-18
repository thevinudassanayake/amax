import { cron, defineWorkflow, step } from "@amax/workflows";
import { JOBS } from "./contracts";
import { writeBriefing } from "./server/agents";
import { writeFacts } from "./server/facts-job";
import { matchSkills } from "./server/match";
import { researchMarket } from "./server/research";
import { scanRisks } from "./server/risk";
import { writeTrends } from "./server/trends";

// 026 T3: each agent is a 029 workflow on a schedule, switchable like any other (Settings, Workflows,
// and Insights' "Recurring agent work"). Each run's output is a plain summary for the jobs table.
export const briefingWorkflow = defineWorkflow({
  name: JOBS.briefing, title: "Strategy briefing (daily)",
  run: async (ctx, input) => {
    const refresh = (input as { refresh?: boolean } | undefined)?.refresh === true;
    await step("facts", (s) => writeFacts(ctx.tenantId, s, undefined, !refresh), { timeout: "5m" });
    return step("write", (s) => writeBriefing(ctx.tenantId, s), { timeout: "5m", retry: { maxAttempts: 2 } });
  },
});
export const riskWorkflow = defineWorkflow({ name: JOBS.riskScan, title: "Project risk scan", run: async (ctx) => step("scan", () => scanRisks(ctx.tenantId), { timeout: "5m" }) });
export const matchWorkflow = defineWorkflow({ name: JOBS.skillsMatch, title: "Skills-to-opportunity match", run: async (ctx) => step("match", () => matchSkills(ctx.tenantId), { timeout: "5m" }) });
export const researchWorkflow = defineWorkflow({
  name: JOBS.research, title: "Internet demand research",
  run: async (ctx) => {
    const cards = await step("research", () => researchMarket(ctx.tenantId), { timeout: "5m" });
    const trends = await step("trends", () => writeTrends(ctx.tenantId), { timeout: "5m" });
    return { summary: `${cards.summary}; ${trends.summary}` };
  },
});

export const schedules = [
  cron({ name: JOBS.briefing, title: "Strategy briefing (daily)", workflow: JOBS.briefing, cron: "0 7 * * *", description: "This week's briefing from the week's production releases, rollbacks and completed payment milestones, each point with its sources; each run replaces the last" }),
  cron({ name: JOBS.riskScan, title: "Project risk scan", workflow: JOBS.riskScan, cron: "0 6 * * *", description: "Allocations, approved leave and logged hours on each project" }),
  cron({ name: JOBS.skillsMatch, title: "Skills-to-opportunity match", workflow: JOBS.skillsMatch, cron: "0 6 * * 1", description: "Who rolls off, what they're certified in, and the open pipeline" }),
  cron({ name: JOBS.research, title: "Internet demand research", workflow: JOBS.research, cron: "0 5 * * 1", description: "Public job listings and tech news, matched to the skills on the bench, and the week's news grouped into trends" }),
];
export const workflows = [briefingWorkflow, riskWorkflow, matchWorkflow, researchWorkflow];
