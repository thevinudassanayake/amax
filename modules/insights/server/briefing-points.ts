import { z } from "zod";
import { CONFIDENCE, type InsightRef } from "../contracts";
import { SourceInput } from "./write";

const rating = z.number().int().min(1).max(3).default(2);
export const Point = z.object({ title: z.string().min(3).max(120), body: z.string().max(600), suggestion: z.string().max(300).nullish(), confidence: z.enum(CONFIDENCE), impact: rating, urgency: rating, sources: z.array(SourceInput).max(6) });
export type Point = z.infer<typeof Point>;

export const sentenceCount = (text: string) => text.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9$"(])/).filter(Boolean).length;
const MAX_POINTS = 5, MAX_SENTENCES = 3;

const keyOf = (s: { label: string; evidenceRef: string }) => `${s.label}\n${s.evidenceRef}`;
const byImportance = (a: { impact: number; urgency: number; newest: string }, b: typeof a) => b.impact + b.urgency - (a.impact + a.urgency) || (a.newest < b.newest ? 1 : a.newest > b.newest ? -1 : 0);

export function sourced(proposed: unknown[], given: Pick<InsightRef, "sources" | "asOf" | "scope" | "needs">[]) {
  return proposed.flatMap((p) => {
    const v = Point.safeParse(p);
    if (!v.success || sentenceCount(v.data.body) > MAX_SENTENCES) return [];
    const sources = v.data.sources.filter((s) => given.some((i) => i.sources.some((x) => keyOf(x) === keyOf(s))));
    const from = given.filter((i) => i.sources.some((x) => sources.some((s) => keyOf(s) === keyOf(x))));
    const newest = from.reduce((day, i) => ((i.asOf ?? "") > day ? i.asOf : day), "");
    return sources.length ? [{ ...v.data, sources, newest, scope: from.find((i) => i.scope)?.scope ?? null, needs: from.find((i) => i.needs)?.needs ?? given.find((i) => i.needs)?.needs ?? null }] : [];
  }).sort(byImportance).slice(0, MAX_POINTS);
}
