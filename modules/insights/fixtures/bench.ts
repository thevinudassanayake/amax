import type { Tx } from "@amax/db";
import type { contextFor } from "@amax/core/server";
import { listPeople } from "@amax/hr/contracts";
import { getOpportunityRef } from "@amax/presales/contracts";

const DEAL = "PS-0139";

/** The seeded Bench card's deal and free people, read from the demo records so each row can be pinned by id. */
export async function benchRows(tx: Tx, ctx: ReturnType<typeof contextFor.job>) {
  const deal = await getOpportunityRef(tx, DEAL);
  const people = (await listPeople(tx, ctx, { status: ["active"] })).slice(0, 3);
  return {
    people: people.map((p) => ({ id: p.id, name: p.name, skills: p.title ? [p.title] : [] })),
    peopleMore: 0,
    dealList: deal ? [{ id: deal.id, number: deal.number, title: deal.title, client: deal.client, stage: deal.stage, valueUsd: Number(deal.valueUsd.amount), href: `/presales/o/${deal.number}`, skills: [], people: [], reason: "An open deal in the demo pipeline" }] : [],
  };
}
