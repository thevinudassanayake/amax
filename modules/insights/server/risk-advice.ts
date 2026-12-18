import { shortDay } from "./days";
import type { InsightInput } from "./write";

export type Advice = { action: string; reasons: string[]; effect: string };
type Data = Record<string, unknown>;

const n = (v: unknown) => (typeof v === "number" ? v : 0);
const plural = (c: number, word: string) => `${c} ${word}${c === 1 ? "" : "s"}`;

function delivery(d: Data): Advice {
  const left = n(d.daysLeft), tasks = n(d.tasksLeft), late = d.needed == null ? null : Math.ceil(n(d.needed) - left), review = n(d.reviewPoints);
  const reasons = [`${plural(tasks, "task")} left with ${plural(left, "day")} to go`, `${plural(n(d.sprintDone), "task")} finished in ${plural(n(d.since), "day")}`, ...(review ? [`${n(d.reviewsSkipped)} of ${n(d.reviewsHeld)} reviews skipped, ${review} points of risk`] : [])];
  const kept = review ? ` The ${review} points from skipped reviews stay until the next reviews are attended.` : "";
  if (late === null) return { action: "Get the first tasks finished, then plan the date again.", reasons, effect: `Once work is finishing, amax can say whether the go-live date holds.${kept}` };
  if (late <= 0) return { action: review ? "Keep the plan, attend the next review and look again next week." : "Keep the plan and look again next week.", reasons, effect: `The date holds at the current pace.${kept}` };
  const to = d.finishOn ? `Move the go-live to ${shortDay(String(d.finishOn))}, or add` : "Add";
  const risk = review ? `the time part of the risk falls to about 0%.${kept}` : "the risk falls to about 0%.";
  return { action: `${to} enough capacity to finish ${plural(tasks, "task")} in ${plural(left, "day")}.`, reasons, effect: `Either way the ${plural(late, "day")} delay goes away and ${risk}` };
}

function commercial(d: Data): Advice {
  const invoiced = n(d.invoiced), behind = n(d.percent);
  if (d.percent == null) return { action: "Check the invoice plan for this project.", reasons: [`${invoiced}% invoiced`], effect: "With start and go-live dates set, amax can compare invoicing with the calendar." };
  const reasons = [`${n(d.elapsed)}% of the time to the go-live has passed`, `${invoiced}% invoiced`];
  if (!behind) return { action: "Keep invoicing on the current plan.", reasons, effect: "Invoicing keeps pace with the calendar." };
  return { action: `Invoice the next milestone now: invoicing is ${behind} points behind the calendar.`, reasons, effect: `Invoicing ${behind}% of the contract closes the gap and the risk falls to about 0%.` };
}

function people(d: Data): Advice {
  const away = Array.isArray(d.people) ? (d.people as { name: string; days: number }[]) : [], top = away[0], drop = n(d.drop);
  const reasons = [...away.slice(0, 3).map((x) => `${x.name}: ${plural(x.days, "day")} away`), ...(drop ? [`Logged hours down ${drop}%`] : [])];
  const action = top ? `Plan cover for ${top.name}'s ${plural(top.days, "day")} away, or move that work to someone free.` : "Ask the team why logged hours fell and agree a plan.";
  return { action, reasons, effect: top ? `Covering the days away removes the leave part of the risk (now ${n(d.percent)}%).` : "Hours back at the earlier level take the risk down with them." };
}

const BY_TAB: Record<string, (d: Data) => Advice> = { delivery, commercial, people };

export function withAdvice(row: InsightInput): InsightInput {
  const make = BY_TAB[String(row.data?.tab)];
  if (!make) return row;
  const advice = make(row.data!);
  return { ...row, suggestion: advice.action, data: { ...row.data, advice } };
}
