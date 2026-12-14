import { OPEN_STAGES, STAGE_CHANCE, type OpportunityRef, type Stage } from "@amax/presales/contracts";

export type StageDeal = { number: string; title: string; chance: number; value: string | null; weighted: string | null; setByOwner: boolean };
export type StageRow = { stage: Stage; standard: number; chance: number; setByOwner: boolean; deals: StageDeal[]; value: string | null; weighted: string | null };

const total = (xs: (string | null)[]) => (xs.some((x) => x === null) ? null : String(xs.reduce((n, x) => n + Number(x), 0)));

export function stagesOf(open: OpportunityRef[], money: boolean): StageRow[] {
  return OPEN_STAGES.map((stage): StageRow => {
    const standard = STAGE_CHANCE[stage];
    const deals = open.filter((o) => o.stage === stage).map((o): StageDeal => ({ number: o.number, title: o.title, chance: o.winChance, setByOwner: o.winChance !== standard,
      value: money ? o.valueUsd.amount : null, weighted: money ? String((Number(o.valueUsd.amount) * o.winChance) / 100) : null }));
    const chances = [...new Set(deals.map((d) => d.chance))];
    return { stage, standard, chance: chances.length === 1 ? chances[0] : standard, setByOwner: deals.some((d) => d.setByOwner), deals, value: deals.length ? total(deals.map((d) => d.value)) : "0", weighted: deals.length ? total(deals.map((d) => d.weighted)) : "0" };
  });
}
