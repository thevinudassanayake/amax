import { PinButton } from "@amax/ui";
import type { InsightRef } from "../contracts";
import { insightPin, viewPin } from "../pins";
import { weekOf } from "../server/days";
import { AskButton } from "./AskButton";
import { num, Src } from "./parts";
import "./briefing.css";

const WRITER: Record<string, string> = { "job:insights.briefing": "the strategy agent" };
const writer = (by: string) => WRITER[by.split(" for ")[0]] ?? by;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).replace(",", "");
const AREA: [RegExp, string][] = [[/^\/finance/, "Money"], [/^\/delivery/, "Delivery"]];
const areaOf = (p: InsightRef) => AREA.find(([re]) => p.sources.some((s) => re.test(s.evidenceRef)))?.[1] ?? "Insight";
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function Briefing({ points, horizon }: { points: InsightRef[]; horizon: string }) {
  const pin = viewPin("This week's briefing", horizon);
  if (!points.length) return <section className="brief pinnable"><h2>This week&apos;s briefing</h2><PinButton pin={pin} /><p className="sub">No briefing yet. The strategy agent writes one every day from the week&apos;s events and the current insights.</p></section>;
  const signals = Math.max(...points.map((p) => num(p.data.signals)));
  const week = weekOf(points[0].asOf);
  const evidence = [...new Map(points.flatMap((p) => p.sources).map((s) => [`${s.label}${s.evidenceRef}`, s])).values()];
  return (
    <section className="brief pinnable" aria-labelledby="brief-title">
      <span className="micro">Written by {writer(points[0].recordedBy)} · {day(points[0].asOf)}{signals ? ` · ${signals.toLocaleString("en-US")} signals` : ""}</span>
      <h2 id="brief-title">This week&apos;s briefing</h2>
      <PinButton pin={pin} />
      <p className="sub">What happened this week and what lands next, the most important first. Every point links to its evidence.</p>
      <div className="win"><span>{day(week.from)} – {day(week.to)}</span><span>Updated daily</span></div>
      <p className="how">How it is written: the agent reads the releases, payments and milestones dated this week, Monday to Sunday. It runs every day and replaces the day before.</p>
      <ol className="cards">
        {points.map((p) => (
          <li key={p.id} className="pinnable">
            <span className="kind">{areaOf(p)} · {cap(p.confidence)} confidence</span>
            <b>{p.title}</b>
            <p>{p.body}</p>
            {p.suggestion && <div className="sg"><b>Suggest:</b> {p.suggestion}</div>}
            <Src sources={p.sources} confidence={p.confidence} asOf={p.asOf} />
            <PinButton pin={insightPin(p)} quiet />
          </li>
        ))}
      </ol>
      <div className="actions">
        <AskButton className="btn" label="Discuss with amax" prompt="Let's discuss this week's briefing. " pin={pin} />
        <details className="evidence">
          <summary className="btn ghost">Show evidence</summary>
          <ul>{evidence.map((s) => <li key={`${s.label}${s.evidenceRef}`}><a href={s.evidenceRef}>{s.label}</a></li>)}</ul>
        </details>
      </div>
    </section>
  );
}
