import { expect, it } from "vitest";
import { sentenceCount, sourced } from "../server/briefing-points";
import type { InsightRef } from "../contracts";

const src = { label: "allocations", evidenceRef: "/allocations" };
const given = [{ sources: [src], scope: null, needs: null }] as unknown as InsightRef[];
const point = (body: string) => ({ title: "A point", body, suggestion: null, confidence: "medium", sources: [src] });

it("AC1 a briefing point keeps at most three sentences and up to five points are kept", () => {
  expect(sentenceCount("Margin is 29.6% against a 35% target. Leave runs Oct 19–21. $14,200 is not invoiced.")).toBe(3);
  const kept = sourced([point("One. Two. Three."), point("One. Two. Three. Four."), ...[1, 2, 3, 4, 5, 6].map((n) => point(`Point ${n}.`))], given);
  expect([kept.length, kept.every((p) => sentenceCount(p.body) <= 3)]).toEqual([5, true]);
});
