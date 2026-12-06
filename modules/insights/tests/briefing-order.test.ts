import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { sourced } from "../server/briefing-points";

const src = (n: string) => ({ label: n, evidenceRef: `/${n}` });
const given = [["a", "2026-10-01"], ["b", "2026-10-10"], ["c", "2026-10-05"]].map(([n, asOf]) => ({ sources: [src(n)], asOf, scope: null, needs: null })) as unknown as InsightRef[];
const point = (title: string, from: string, impact: number, urgency: number) => ({ title, body: "One.", suggestion: null, confidence: "medium", impact, urgency, sources: [src(from)] });

it("AC4 points are ordered by impact plus urgency, then by the newest source day", () => {
  const out = sourced([point("Low one", "c", 1, 1), point("Older tie", "a", 2, 2), point("Top one", "c", 3, 3), point("Newer tie", "b", 2, 2), { ...point("Unrated", "c", 2, 2), impact: undefined, urgency: undefined }], given);
  expect(out.map((p) => p.title)).toEqual(["Top one", "Newer tie", "Unrated", "Older tie", "Low one"]);
});
