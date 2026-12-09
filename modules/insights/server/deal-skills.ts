import type { OpportunityRef } from "@amax/presales/contracts";
import { mentions } from "./research-sources";

/** The skills a deal needs, read from its service text (and title) with the company's match words. */
export function dealSkills(deal: Pick<OpportunityRef, "title" | "service">, terms: Record<string, string[]>): string[] {
  const text = [deal.service ?? "", deal.title];
  return Object.keys(terms).filter((skill) => mentions(text, skill, terms) > 0);
}

/** Open deals that need at least one of the given skills, with the skills each needs. */
export function dealsNeeding<T extends Pick<OpportunityRef, "title" | "service">>(deals: T[], skills: string[], terms: Record<string, string[]>) {
  return deals.flatMap((d) => {
    const needs = dealSkills(d, terms).filter((s) => skills.includes(s));
    return needs.length ? [{ deal: d, skills: needs }] : [];
  });
}
