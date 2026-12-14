import { PinButton } from "@amax/ui";
import { viewPin } from "../pins";
import type { StageRow } from "../server/pipeline-stages";

const LABEL: Record<string, string> = { "new-idea": "New idea", lead: "Lead", qualified: "Qualified", proposal: "Proposal", negotiation: "Negotiation" };
const usd = (amount: string | null) => (amount === null ? "–" : Math.round(Number(amount)).toLocaleString("en-US"));
const standards = (rows: StageRow[]) => rows.map((r) => `${LABEL[r.stage]} ${r.standard}%`).join(", ");

type Props = { rows: StageRow[]; open: string | null; weighted: string | null; count: number; won: number; lost: number; horizon: string };

export function Stages({ rows, open, weighted, count, won, lost, horizon }: Props) {
  return (
    <div className="pinnable">
      <h3 className="sub-h">Open pipeline by stage</h3>
      {rows.map((r) => (
        <div className="pstage pinnable" key={r.stage}>
          <div className="nm">{LABEL[r.stage]}<span className={`chip${r.setByOwner ? " own" : ""}`}>{r.chance}%</span>{r.setByOwner && <span className="own-note">set by owner, standard is {r.standard}%</span>}</div>
          <div className="deals">{r.deals.length ? r.deals.map((d) => `${d.title} (${d.number})`).join(", ") : "No deals"}</div>
          <div className="amt val">{usd(r.value === "0" ? null : r.value)}<small>value</small></div>
          <div className="amt wt">{usd(r.weighted === "0" ? null : r.weighted)}<small>weighted</small></div>
          <div className="bar" role="img" aria-label={`${r.chance}% chance of winning`}><i style={{ width: `${r.chance}%` }} /></div>
          <PinButton pin={viewPin(`Open pipeline: ${LABEL[r.stage]} stage`, horizon)} />
        </div>
      ))}
      <div className="pstage total pinnable">
        <div className="nm">Open pipeline</div><div className="deals">{count} {count === 1 ? "deal" : "deals"}</div><div className="amt val">{usd(open)}<small>value</small></div><div className="amt wt">{usd(weighted)}<small>weighted</small></div>
        <PinButton pin={viewPin("Open pipeline", horizon)} />
      </div>
      <div className="box"><b>How weighted works.</b> Each deal's value × its chance of winning, added up. Each stage starts at a standard chance ({standards(rows)}); the deal's owner can set another.
        {open !== null && weighted !== null && ` So if every deal closed we would earn ${usd(open)}, and a realistic expectation is about ${usd(weighted)}.`}</div>
      <p className="how">Closed this year: {won} won, {lost} lost. That is where the win rate comes from.</p>
    </div>
  );
}
