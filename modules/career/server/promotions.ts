import type { Tx } from "@amax/db";
import { listPeople, type Reader } from "@amax/hr/contracts";
import { careerData } from "./career";
import { isUpward } from "./grade";

export type Promotion = { personId: string; on: string; before: string; after: string };

export async function promotionsBetween(tx: Tx, reader: Reader, range: { from: string; to: string }): Promise<Promotion[]> {
  const found: Promotion[] = [];
  for (const person of (await listPeople(tx, reader)).filter((x) => (!x.joinedOn || x.joinedOn <= range.to) && (!x.leftOn || x.leftOn >= range.from))) {
    const data = await careerData(tx, reader, reader.tenantId, person.id);
    for (const e of data?.events ?? []) {
      if (e.kind === "grade" && e.on >= range.from && e.on <= range.to && isUpward(e.before, e.after)) found.push({ personId: person.id, on: e.on, before: e.before, after: e.after });
    }
  }
  return found.sort((x, y) => x.on.localeCompare(y.on) || x.personId.localeCompare(y.personId));
}
