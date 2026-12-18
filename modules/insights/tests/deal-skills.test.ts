import { describe, expect, it } from "vitest";
import { dealSkills, dealsNeeding } from "../server/deal-skills";
import { TERMS } from "../server/research-sources";

describe("209 AC12 deal skill from service text", () => {
  it("AC12 a deal's skills come from its service text and the settings", () => {
    const a = { title: "Portal rebuild", service: "ASP.NET and React web app" }, b = { title: "Pipeline", service: "Data engineer team" };
    expect(dealSkills(a, TERMS).sort()).toEqual([".NET", "React"]);
    expect(dealSkills({ title: "Support", service: null }, TERMS)).toEqual([]);
    expect(dealsNeeding([a, b], ["Data"], TERMS).map((x) => x.deal)).toEqual([b]);
    expect(dealSkills(b, { Pipelines: ["data engineer"] })).toEqual(["Pipelines"]);
  });
});
