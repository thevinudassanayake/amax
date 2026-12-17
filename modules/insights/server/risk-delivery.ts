import type { ProjectRef, ProjectReviews, ProjectSchedule } from "@amax/delivery/contracts";
import { addDays, shortDay } from "./days";
import { gap } from "./risk-days";
import type { InsightInput } from "./write";

const MOVE = 5, PER_SKIPPED = 5, MOST_FROM_REVIEWS = 15;

const headline = (pace: number, short: number, finish: string) => {
  const late = Math.ceil(short);
  if (pace === 0) return "Nothing finished yet.";
  if (short <= 0) return `On time, ${Math.floor(-short)} days to spare.`;
  return `${late} day${late === 1 ? "" : "s"} late. Done about ${finish}.`;
};

export const trendOf = (before: number | null, now: number) => (before === null ? "steady" : now - before >= MOVE ? "worse" : before - now >= MOVE ? "better" : "steady");

export function deliveryRisk(p: ProjectRef, s: ProjectSchedule, today: string, before: number | null, reviews?: Pick<ProjectReviews, "held" | "skipped">): InsightInput | null {
  if (!s.goLiveDate || !s.sprintStart || !s.tasksLeft) return null;
  const since = Math.max(gap(s.sprintStart, today), 1), daysLeft = gap(today, s.goLiveDate), pace = s.sprintDone / since;
  const needed = pace > 0 ? s.tasksLeft / pace : Infinity;
  const pace100 = needed === Infinity ? 95 : Math.min(95, Math.max(0, Math.round((1 - daysLeft / needed) * 100)));
  const skipped = reviews?.skipped ?? 0, reviewPoints = Math.min(MOST_FROM_REVIEWS, skipped * PER_SKIPPED), percent = Math.min(95, pace100 + reviewPoints);
  const skippedText = skipped ? ` ${skipped} of ${reviews!.held} reviews skipped.` : "";
  const finishOn = pace > 0 ? addDays(today, Math.ceil(needed)) : null;
  return {
    kind: "risk", key: `risk:delivery:${p.key}`, title: p.name, body: `${headline(pace, needed - daysLeft, finishOn ? shortDay(finishOn) : "")}${skippedText}`,
    confidence: since >= 5 ? "high" : "medium", asOf: today, scope: p.legalEntityId,
    data: { tab: "delivery", projectId: p.id, percent, trend: trendOf(before, percent), timePercent: pace100, reviewPoints, due: `Go-live on ${shortDay(s.goLiveDate)}`, action: "Ask amax", project: p.key,
      daysLeft, tasksLeft: s.tasksLeft, sprintStart: s.sprintStart, sprintDone: s.sprintDone, since, pace: Math.round(pace * 100) / 100,
      needed: pace > 0 ? Math.round(needed * 10) / 10 : null, goLive: s.goLiveDate, finishOn, ...(skipped ? { reviewsSkipped: skipped, reviewsHeld: reviews!.held } : {}) },
    sources: [{ label: "sprint and proposals in Projects", evidenceRef: `/delivery/p/${p.key}` }, ...(skipped ? [{ label: "project reviews", evidenceRef: `/delivery/p/${p.key}` }] : [])],
  };
}
