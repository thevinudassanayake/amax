import type { InsightRef } from "../contracts";
import type { Advice } from "../server/risk-advice";
import "./advice.css";

export function RiskAdvice({ r }: { r: InsightRef }) {
  const a = r.data.advice as Advice | undefined;
  if (!a) return null;
  return (
    <details className="advice">
      <summary>Suggestion</summary>
      <div className="advice-body">
        <b>{a.action}</b>
        <ul>{a.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="muted small"><b>Expected effect:</b> {a.effect}</p>
      </div>
    </details>
  );
}
