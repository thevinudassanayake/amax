import type { InsightRef } from "../contracts";
import { shortDay } from "../server/days";
import { meter, RiskLine, Trend } from "./RiskLine";
import { num } from "./parts";

const askFor = (title: string) => `Tell me how ${title} is going commercially so far, like a colleague would, in words only: no numbers, amounts or percentages. What is going well, what is still to send, and what should we do next?`;
const riskOf = (r: InsightRef) => (r.data.percent == null ? null : num(r.data.percent));
const order = (a: InsightRef, b: InsightRef) => {
  const [x, y] = [riskOf(a), riskOf(b)];
  return x !== null && y !== null ? y - x : x !== null ? -1 : y !== null ? 1 : num(a.data.invoiced) - num(b.data.invoiced);
};

export function RiskCommercial({ rows }: { rows: InsightRef[] }) {
  return (
    <div className="stories">{[...rows].sort(order).map((r) => {
      const invoiced = num(r.data.invoiced), risk = riskOf(r);
      return <RiskLine key={r.id} r={r} tone={risk === null ? "var(--violet)" : meter(risk)} big={risk ?? invoiced} label={risk === null ? "invoiced" : "behind on invoicing"} level={risk !== null} button="Ask amax" prompt={askFor(r.title)} sub={<>{String(r.data.kind ?? "")}{r.data.goLive ? ` · Goes live ${shortDay(String(r.data.goLive))}` : ""}{r.data.trend ? <> · <Trend t={r.data.trend} /></> : ""}{r.data.stale ? " · not refreshed" : ""}</>}
        mid={<><span className="story-say">{r.body}</span>{r.data.elapsed != null && <small className="muted">{num(r.data.elapsed)}% of the time to the next release has passed</small>}<span className="graph" aria-hidden="true"><span className="g-track"><i className="g-ok" style={{ width: `${invoiced}%` }} /><b className="g-flag" /></span></span></>} />;
    })}</div>
  );
}
