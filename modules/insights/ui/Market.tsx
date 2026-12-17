import { facet, PinButton } from "@amax/ui";
import { insightPin, viewPin } from "../pins";
import type { Insights } from "../server/views";
import { num, Src, Stat } from "./parts";
import "./market.css";

const usd = (amount: string | null) => (amount === null ? "–" : `$${Math.round(Number(amount)).toLocaleString("en-US")}`);
type Row = { title: string; site?: string; why?: string };
const rows = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : []);

export function Market({ m, horizon }: { m: Insights["market"]; horizon: string }) {
  const p = m.position, w = m.win, live = m.pipeline;
  const src = w ? { won: num(w.data.won), lost: num(w.data.lost) } : live ? live.value : { won: 0, lost: 0 };
  const won = src.won, closed = won + src.lost, rate = w && typeof w.data.winRate === "number" ? w.data.winRate : closed > 0 ? Math.round((won / closed) * 100) : null;
  const peers = Array.isArray(p?.data.peers) ? (p!.data.peers as [string, number][]) : [];
  const voice = p && p.data.shareOfVoice != null && p.data.rank != null, stars = p && p.data.rating != null, delta = w?.data.delta;
  const counted = rows(p?.data.counted), left = rows(p?.data.left);
  return (
    <section className="card pinnable" aria-labelledby="market-title">
      <div className="card-head"><h2 id="market-title">Market position</h2><PinButton pin={viewPin("Market position", horizon)} /></div>
      <div className="split three">
        <Stat k="Win rate" value={rate === null ? "–" : `${rate}%`} how="Won ÷ (won + lost) deals closed from Jan 1 to today, from Presales."
          note={<span className="muted small">{closed === 0 ? "No closed deals yet" : `${won} of ${closed} closed deals won`}{typeof delta === "number" && <> · <span className="up">{delta >= 0 ? "↑" : "↓"} {Math.abs(delta)} pts</span></>}</span>}
          pin={<PinButton pin={w ? insightPin(w) : viewPin("Win rate", horizon)} />} />
        <Stat k="Share of voice" value={voice ? `${num(p!.data.shareOfVoice)}%` : "–"} how="Our mentions ÷ all firms' mentions in articles by others, last 12 months. Our own articles and a competitor's own site are left out."
          note={<span className="muted small">{voice ? `${num(p!.data.mentions)} of ${num(p!.data.totalMentions)} mentions, counted in ${num(p!.data.articles)} articles by others · rank ${num(p!.data.rank)} of ${num(p!.data.firms)} firms` : p?.data.hasUs === true ? `No mention of us counted yet, among ${num(p.data.totalMentions)} mentions of all firms` : "Not measured yet: mark which firm is us"}</span>} pin={<PinButton pin={p ? insightPin(p) : viewPin("Share of voice", horizon)} />} />
        <Stat k="Review rating" value={stars ? String(num(p!.data.rating)) : "–"} how="Average of the stars of public reviews. A review we wrote and a review with no stars are left out."
          note={<span className="muted small">{stars ? `${num(p!.data.reviews)} reviews` : "Not measured yet"}</span>} pin={<PinButton pin={p ? insightPin(p) : viewPin("Review rating", horizon)} />} />
      </div>
      {w && <Src sources={w.sources} confidence={w.confidence} asOf={w.asOf} />}
      {p && <>
        {peers.length > 0 && <div className="k muted peers">How buyers see you against peers</div>}
        <Src sources={p.sources} confidence={p.confidence} asOf={p.asOf} tail={p.body} />
        {peers.map(([label, score]) => (
          <div className="vs pinnable" key={label}><span>{label}</span><div className="meter" aria-hidden="true"><i style={{ width: `${score * 10}%`, background: score >= 5 ? "var(--violet)" : "var(--amber)" }} /></div><b>{score}</b><PinButton pin={facet(insightPin(p), `, ${label.toLowerCase()}`)} /></div>
        ))}
      </>}
      {live && (
        <p className="live pinnable">Open pipeline {usd(live.value.open)} across {live.value.count} deals ({usd(live.value.weighted)} weighted); {live.value.won} of {live.value.won + live.value.lost} closed deals won.
          <Src sources={live.sources} /><PinButton pin={viewPin("Open pipeline", horizon)} /></p>
      )}
      {(counted.length > 0 || left.length > 0) && (
        <details className="evidence"><summary>Show evidence</summary><ul>
          {counted.map((c) => <li key={`c${c.title}`}>Counted: "{c.title}"{c.site && `, ${c.site}`}.</li>)}
          {left.map((c) => <li key={`l${c.title}`}>Left out: "{c.title}", because {c.why}.</li>)}
        </ul></details>
      )}
    </section>
  );
}
