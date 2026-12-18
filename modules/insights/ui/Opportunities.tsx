import { PinButton } from "@amax/ui";
import type { InsightRef, InsightSource } from "../contracts";
import { insightPin, viewPin } from "../pins";
import { AskButton } from "./AskButton";
import { shortDay } from "../server/days";
import { marginMeaning, type MarginData, type MarginDeal } from "../server/margin";
import { Evidence, Explain, Tag } from "./explain";
import { Src } from "./parts";

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${((i * 220) / (values.length - 1)).toFixed(1)},${(32 - ((v - min) / Math.max(1, max - min)) * 28).toFixed(1)}`).join(" ");
  return <svg className="spark" viewBox="0 0 220 36" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} fill="none" stroke="var(--violet)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

const demandOf = (o: InsightRef) => {
  const chip = String(o.data.chip ?? ""), m = /(\d+)\s*%/.exec(chip);
  return m ? Number(m[1]) * (chip.includes("↓") ? -1 : 1) : /steady/i.test(chip) ? 0 : null;
};
export const byDemandThenFit = (items: InsightRef[]) => [...items].sort((a, b) => {
  const [x, y] = [demandOf(a), demandOf(b)];
  return (y ?? -1000) - (x ?? -1000) || Number(b.data.fit ?? 0) - Number(a.data.fit ?? 0);
});

const labelled = (sources: InsightSource[]) => sources.map((s) => (s.evidenceRef.startsWith("/") && !/\((internal|public)\)/.test(s.label) ? { ...s, label: `${s.label} (internal)` } : s));

// 213: what a card keeps beyond its title, written by the Monday jobs (see research.ts and match.ts).
type Saved = { title: string; link: string; feed: string; kind: string; reason?: string };
type FreePerson = { id?: string; name: string; skills: string[] };
type BenchDeal = MarginDeal & { id?: string; client?: string; skills?: string[]; people?: string[] };
const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const marginOf = (o: InsightRef) => (o.data.margin && typeof o.data.margin === "object" ? (o.data.margin as MarginData) : null);
const usd = (n: number) => Math.round(n).toLocaleString("en-US");
/** The footer without its margin part, which the margin block shows in full. */
const footOf = (o: InsightRef) => String(o.data.foot ?? "").split(" · ").filter((p) => !(marginOf(o) && p.startsWith("Margin potential:"))).join(" · ");

/** AC-9: the level, then Presales in brackets with each deal counted (the first three, then how many more). */
function Margin({ o, m }: { o: InsightRef; m: MarginData }) {
  if (m.hidden) return <div className="mg"><b>Margin potential: hidden</b><small>Money is for Finance and Leadership.</small></div>;
  const shown = m.deals.slice(0, 3), more = m.deals.length - shown.length;
  return (
    <div className="mg">
      <b>Margin potential: {m.word}</b>{" "}
      (Presales: {shown.length ? shown.map((d, i) => <span key={d.number}>{i > 0 && "; "}{d.title}, <a href={d.href}>{d.number}</a>, {d.stage}{d.valueUsd === undefined ? "" : `, ${usd(d.valueUsd)} USD`}</span>) : "no open deal needs this skill"}{more > 0 && ` and ${more} more`})
      <small>{marginMeaning(m)} As of {shortDay(o.asOf)}.</small>
    </div>
  );
}

const peopleIn = (o: InsightRef, horizon: string) => Number((o.data.fits as Record<string, number> | undefined)?.[horizon] ?? o.data.fit ?? 0);

export function Opportunities({ items, horizon }: { items: InsightRef[]; horizon: string }) {
  return (
    <section className="card pinnable" aria-labelledby="opp-title">
      <div className="card-head"><h2 id="opp-title">Opportunities from your skills</h2><span className="muted small">Your people&apos;s skills matched with market demand</span><PinButton pin={viewPin("Opportunities from your skills", horizon)} /></div>
      {!items.length ? <p className="empty-line">No opportunity cards this week. A Bench card needs people with less planned than the month before; a market card needs one of your free skills mentioned in public listings. Neither was found. The match runs every Monday.</p> : (
        <div className="opp">
          {byDemandThenFit(items).map((o) => {
            const spark = Array.isArray(o.data.spark) ? (o.data.spark as number[]) : [];
            const items = list<Saved>(o.data.items), deals = list<BenchDeal>(o.data.dealList), people = list<FreePerson>(o.data.people), margin = marginOf(o);
            const actions = Array.isArray(o.data.actions) ? (o.data.actions as string[]) : [String(o.data.action ?? "Discuss")];
            return (
              <article key={o.id} className="tcard pinnable" aria-label={o.title}>
                <div className="row"><span className={`chip ${o.data.tone === "warn" ? "warn" : "good"}`}>{String(o.data.chip ?? "Opportunity")}</span><span className="muted small">{peopleIn(o, horizon)} people fit</span></div>
                <p>{o.title}</p>
                {typeof o.data.line === "string" && <p className="line">{o.data.line}</p>}
                <small className="muted">{o.body}</small>
                <Src sources={labelled(o.sources)} confidence={o.confidence} asOf={o.asOf} />
                {spark.length > 1 && <><Spark values={spark} /><span className="sr">Demand trend: {spark.join(", ")}</span></>}
                {margin && <Margin o={o} m={margin} />}
                {deals.length > 0 && (
                  <ul className="dl" aria-label="Deals that really need these skills">
                    {deals.map((d) => <li key={d.number} className="pinnable"><a href={d.href}>{d.title} ({d.number})</a><small>{d.client ? `${d.client}, ` : ""}{d.stage}{d.people?.length ? `, fits ${d.people.join(", ")}` : ""}{d.reason ? ` · ${d.reason}` : ""}</small>{d.id ? <PinButton pin={{ label: `${d.number} ${d.title}`, tool: "get_opportunity", args: { opportunityId: d.id } }} /> : <small className="muted">Pinnable after the next match run</small>}</li>)}
                  </ul>
                )}
                {items.length > 0 && (
                  <Evidence label={`The ${items.length === 1 ? (items[0].kind === "news" ? "news item" : "job") : "jobs and news"} behind this card`} open>
                    <ul>{items.map((it) => <li key={it.link + it.title}><Tag tone={it.kind === "news" ? "warn" : "good"}>{it.kind === "news" ? "News" : "Job"}</Tag><span><a href={it.link}>{it.title}</a> <span className="muted">{it.feed} (public)</span></span>{it.reason && <span className="why">{it.reason}</span>}</li>)}</ul>
                    {Number(o.data.itemsMore ?? 0) > 0 && <p className="rv">and {String(o.data.itemsMore)} more not listed</p>}
                  </Evidence>
                )}
                {people.length > 0 && (
                  <Evidence label="Show who is free">
                    <ul>{people.map((p) => <li key={p.id ?? p.name} className="pinnable"><span /><span>{p.name} <span className="muted">{p.skills.join(", ") || "no skill recorded"}</span></span>{p.id ? <PinButton pin={{ label: p.name, tool: "get_person", args: { personId: p.id } }} /> : <small className="muted">Pinnable after the next match run</small>}</li>)}</ul>
                    {Number(o.data.peopleMore ?? 0) > 0 && <p className="rv">and {String(o.data.peopleMore)} more</p>}
                  </Evidence>
                )}
                {typeof o.data.reviewed === "boolean" && <span className="rv">{o.data.reviewed ? "Checked by the agent" : "Not checked by the agent"}</span>}
                <div className="foot"><span>{footOf(o)}</span><span className="acts">{actions.map((action) => <AskButton key={action} label={action} name={`${action}: ${o.title}`} prompt={`${action} for ${o.title}: `} pin={insightPin(o)} />)}</span></div>
                <PinButton pin={insightPin(o)} />
              </article>
            );
          })}
        </div>
      )}
      <Explain title="How these cards are made.">Every Monday, code reads public job posts and news and finds those that name a skill our free people have; an agent then checks that each one is really about the skill and says why. A <b>mention</b> is one item the agent kept. <b>Margin potential</b> is the value of our own open Presales deals that need the skill. A <b>Bench</b> card shows who is free in a month and the open deals that really need their skills.</Explain>
    </section>
  );
}
