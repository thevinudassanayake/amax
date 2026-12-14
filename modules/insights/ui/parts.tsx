import type { ReactNode } from "react";
import type { InsightSource } from "../contracts";
import { shortDay } from "../server/days";

const listed = (xs: ReactNode[]) => xs.flatMap((x, i) => (i === 0 ? [x] : [i === xs.length - 1 ? " and " : ", ", x]));

/** AC-1: what an insight rests on, each source linked to its evidence, with its confidence and date. A long list collapses to one short line with its links under "Show evidence". */
export const SRC_SHORT = 3;
export function Src({ sources, confidence, asOf, tail }: { sources: InsightSource[]; confidence?: string; asOf?: string; tail?: string }) {
  const links = sources.map((s) => <a key={`${s.label}${s.evidenceRef}`} href={s.evidenceRef}>{s.label}</a>);
  if (sources.length > SRC_SHORT)
    return (
      <small className="src">
        From {sources.length} sources{confidence && `; ${confidence} confidence`}{asOf && `; ${shortDay(asOf)}`}{tail && `. ${tail}`}
        <details className="src-all"><summary>Show evidence</summary><ul>{links.map((l, i) => <li key={sources[i].evidenceRef + i}>{l}</li>)}</ul></details>
      </small>
    );
  return (
    <small className="src">
      From {listed(links)}
      {`; ${sources.length} signal${sources.length === 1 ? "" : "s"}`}{confidence && `; ${confidence} confidence`}{asOf && `; ${shortDay(asOf)}`}{tail && `. ${tail}`}
    </small>
  );
}

export function ExportLink({ filename, csv, label }: { filename: string; csv: string; label: string }) {
  return (
    <a className="btn" download={filename} href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4-4 4 4 4-4M5 20h14" /></svg>{label}<span className="sr"> as CSV</span>
    </a>
  );
}

/** A stat in a card's split row, pinned to what it shows. */
export function Stat({ k, value, note, pin, how }: { k: string; value: string; note: ReactNode; pin: ReactNode; how?: string }) {
  return <div className="pinnable"><div className="k">{k}</div><div className="big">{value}</div>{note}{how && <small className="how">{how}</small>}{pin}</div>;
}

export const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));
