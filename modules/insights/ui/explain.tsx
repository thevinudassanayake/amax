import type { ReactNode } from "react";
import "./research.css";

// The few shared pieces the World trends, Opportunities and Bench blocks use (213): a plain-words
// "how this is made" box, a "Show evidence" fold, and a small tag. Nothing here is specific to one block.

/** A short plain-words box saying how the block's content is made. */
export function Explain({ title, children }: { title: string; children: ReactNode }) {
  return <p className="ex"><b>{title}</b> {children}</p>;
}

/** A closed-by-default fold for the evidence behind a card; keyboard-operable as a native <details>. */
export function Evidence({ label = "Show evidence", open, children }: { label?: string; open?: boolean; children: ReactNode }) {
  return <details className="evd" open={open}><summary>{label}</summary>{children}</details>;
}

/** A small tag: Job or News on an item, Take on, Watch or Skip on a trend. */
export function Tag({ tone, children }: { tone: "good" | "warn" | "quiet"; children: ReactNode }) {
  return <span className={`tg ${tone}`}>{children}</span>;
}
