import type { InsightRef } from "../contracts";
import { insightPin } from "../pins";
import { shortDay } from "../server/days";
import type { Advice } from "../server/risk-advice";
import { AskButton } from "./AskButton";
import "./advice.css";

type Decision = { decision: string; by: string; on: string; note: string | null };
const WORD: Record<string, string> = { accepted: "Accepted", changed: "Changed", dismissed: "Dismissed" };

const asks = (title: string, action: string): [string, string][] => [
  ["Accept", `I accept the suggestion for ${title}: ${action} Record that I accepted it.`],
  ["Change", `I want to change the suggestion for ${title}: ${action} Ask me what to change, then record it as changed with my note.`],
  ["Dismiss", `Dismiss the suggestion for ${title}. Ask me why in a few words, then record it as dismissed.`],
  ["Discuss", `Let's talk about the suggestion for ${title}: ${action} What are the trade-offs? Record nothing yet.`],
];

export function RiskAdvice({ r }: { r: InsightRef }) {
  const a = r.data.advice as Advice | undefined, d = r.data.decision as Decision | undefined;
  if (!a) return null;
  return (
    <details className="advice">
      <summary>Suggestion{d ? ` · ${WORD[d.decision]}` : ""}</summary>
      <div className="advice-body">
        <b>{a.action}</b>
        <ul>{a.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="muted small"><b>Expected effect:</b> {a.effect}</p>
        {d ? <p className="advice-done">{WORD[d.decision]} by {d.by} on {shortDay(d.on)}{d.note ? `: ${d.note}` : ""}</p> : null}
        <span className="advice-act">{asks(r.title, a.action).map(([label, prompt]) => <AskButton key={label} label={label} name={`${label}: ${r.title}`} prompt={prompt} pin={insightPin(r)} />)}</span>
      </div>
    </details>
  );
}
