import { describe, expect, it } from "vitest";
import { contextFor } from "@amax/core/server";
import { hasDb } from "@amax/db/testdb";
import { promotionsBetween } from "../contracts";
import { isUpward } from "../server/grade";
import { T, sharedDb } from "./db";

const GRADES = [
  { before: "E4", after: "E5", up: true },
  { before: "E5", after: "E4", up: false },
  { before: "E5", after: "E5", up: false },
  { before: "e1", after: "E2", up: true },
  { before: "E9", after: "E10", up: true },
  { before: "T2", after: "E3", up: false },
  { before: "Engineer", after: "Senior Engineer", up: false },
  { before: "No grade recorded", after: "E1", up: false },
];

describe("212 a grade move counts only when it goes up", () => {
  it.each(GRADES)("$before to $after", ({ before, after, up }) => expect(isUpward(before, after)).toBe(up));
});

describe.skipIf(!hasDb)("212 Career gives promotions between two days (Postgres)", () => {
  const use = sharedDb();
  const job = contextFor.job(T, "career.promotions-test");

  it("AC1 a grade change inside the range is returned and the day before and the day after are left out", async () => {
    const db = use();
    const between = (from: string, to: string) => db.tx((tx) => promotionsBetween(tx, job, { from, to }));
    expect((await between("2026-02-02", "2026-04-01")).map((p) => [p.on, p.before, p.after])).toEqual([["2026-02-02", "E4", "E5"], ["2026-04-01", "E2", "E3"]]);
    expect(await between("2026-02-03", "2026-03-31")).toEqual([]);
    expect(await between("2026-01-01", "2026-02-01")).toEqual([]);
    expect((await between("2026-01-01", "2026-10-16")).length).toBe(3);
  }, 120_000);

  it("AC2 a grade change made in HR counts when it goes up and is left out when it goes down", async () => {
    const db = use();
    const change = async (employeeNo: string, grade: string) => {
      await db.t.owner`update hr.employment e set ends_on = date '2026-10-31' from hr.person p where p.id = e.person_id and p.employee_no = ${employeeNo} and e.ends_on is null`;
      await db.t.owner`insert into hr.employment (tenant_id, person_id, legal_entity_id, department, grade, manager_person_id, contract, fte, starts_on, currency)
        select e.tenant_id, e.person_id, e.legal_entity_id, e.department, ${grade}, e.manager_person_id, e.contract, e.fte, date '2026-11-01', e.currency
        from hr.employment e join hr.person p on p.id = e.person_id where p.employee_no = ${employeeNo} and e.ends_on = date '2026-10-31'`;
    };
    await change("LL-0233", "E6");
    await change("LL-0102", "M1");
    const found = await db.tx((tx) => promotionsBetween(tx, job, { from: "2026-11-01", to: "2026-11-30" }));
    expect(found.map((p) => [p.on, p.before, p.after])).toEqual([["2026-11-01", "E5", "E6"]]);
  }, 120_000);
});
