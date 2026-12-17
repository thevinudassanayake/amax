import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "@amax/db/testdb";
import { withTenant } from "@amax/db";
import { createRelease, recordDeployment, voidDeployment } from "../server/services";
import { recentDeployments } from "../server/recent";
import { OPEN, T, releaseDb } from "./release-db";

const CASES = [
  { version: "r-deployed", status: "deployed", voided: false, listed: true },
  { version: "r-failed", status: "failed", voided: false, listed: false },
  { version: "r-testing", status: "testing", voided: false, listed: false },
  { version: "r-rolled", status: "rolled-back", voided: false, listed: true },
  { version: "r-voided", status: "deployed", voided: true, listed: false },
] as const;

describe.skipIf(!hasDb)("recent production deployments for the briefing (Postgres)", () => {
  let db: Awaited<ReturnType<typeof releaseDb>>;
  beforeAll(async () => { db = await releaseDb(); });
  afterAll(() => db?.t.drop());

  it("lists only live deployed and rolled-back Prod records", async () => {
    for (const c of CASES) {
      await createRelease(db.admin(), { ...OPEN, projectKey: "RTK", version: c.version });
      await recordDeployment(db.admin(), { projectKey: "RTK", version: c.version, environment: "Prod", status: c.status });
      if (c.voided) await voidDeployment(db.admin(), { projectKey: "RTK", version: c.version, environment: "Prod", reason: "recorded by mistake" });
    }
    const rows = await withTenant(db.app, T, (tx) => recentDeployments(tx, db.sahan, "2000-01-01"));
    const mine = rows.filter((r) => r.projectKey === "RTK").map((r) => r.version).sort();
    expect(mine).toEqual(CASES.filter((c) => c.listed).map((c) => c.version).sort());
  });
});
