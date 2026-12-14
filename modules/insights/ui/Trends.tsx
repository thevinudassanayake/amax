import { PinButton } from "@amax/ui";
import type { InsightRef } from "../contracts";
import { insightPin, viewPin } from "../pins";
import { Explain, Tag } from "./explain";
import { Src } from "./parts";

const VERDICT: Record<string, [tone: "good" | "warn" | "quiet", label: string]> = { "take-on": ["good", "Take on"], watch: ["warn", "Watch"], skip: ["quiet", "Skip"] };

/**
 * A `trend` row (213). The topic is `title`; what happened and why it matters to us is `body`, written by the
 * trends agent. Code, never the agent, fills the facts:
 *   data.verdict  "take-on" | "watch" | "skip"
 *   data.people   { bench: number, total: number }   our people with the skills involved, from Allocations and People
 *   data.deals    { number: string, title: string }[] our open Presales deals that fit, from Presales (number like PS-0139)
 * A row without people or deals (an older one) shows without those chips.
 */
const peopleOf = (t: InsightRef) => {
  const p = t.data.people as { bench?: unknown; total?: unknown } | undefined;
  return p && Number.isFinite(Number(p.bench)) && Number.isFinite(Number(p.total)) ? { bench: Number(p.bench), total: Number(p.total) } : null;
};
const dealsOf = (t: InsightRef) => (Array.isArray(t.data.deals) ? (t.data.deals as { number?: unknown; title?: unknown }[]).filter((d) => typeof d.number === "string" && typeof d.title === "string") as { number: string; title: string }[] : []);

export function Trends({ trends, horizon }: { trends: InsightRef[]; horizon: string }) {
  return (
    <section className="card pinnable" aria-labelledby="trends-title">
      <div className="card-head"><h2 id="trends-title">World trends to act on</h2><span className="chip agent">Market agent</span><PinButton pin={viewPin("World trends to act on", horizon)} /></div>
      {!trends.length ? <p className="empty-line">No trends yet.</p> : trends.map((t) => {
        const [tone, label] = VERDICT[String(t.data.verdict)] ?? VERDICT.watch, people = peopleOf(t), deals = dealsOf(t);
        return (
          <div key={t.id} className="trend2 pinnable">
            <span><Tag tone={tone}>{label}</Tag></span>
            <div className="t"><b>{t.title}</b><p>{t.body}</p>
              {(people || deals.length > 0) && (
                <p className="facts">
                  {people && <span>{people.bench} free in the next 6 months · {people.total} in total with these skills</span>}
                  {deals.length > 0 && <span>Open deals that fit: {deals.map((d, i) => <span key={d.number}>{i > 0 && ", "}<a href={`/presales/o/${d.number}`}>{d.title} ({d.number})</a></span>)}</span>}
                </p>
              )}
              <Src sources={t.sources} confidence={t.confidence} asOf={t.asOf} />
            </div>
            <PinButton pin={insightPin(t)} />
          </div>
        );
      })}
      <Explain title="How this list is made.">Every Monday the market agent reads the news of the last 7 days, groups the articles by topic and gives each topic a tag. <b>Take on</b>: many articles and we have the skills. <b>Watch</b>: a lot of talk, but we lack the skills or the evidence is thin. <b>Skip</b>: it does not fit us. The people and the deals on each row are counted from Allocations, People and Presales.</Explain>
    </section>
  );
}
