import { expect, it } from "vitest";
import type { InsightRef } from "../contracts";
import { byDemandThenFit } from "../ui/Opportunities";

const card = (title: string, chip: string, fit: number) => ({ id: title, title, data: { chip, fit } }) as unknown as InsightRef;

it("AC4 opportunity cards come in order of demand, then people fit, a falling demand below a steady one, and cards with no demand figure last", () => {
  const order = byDemandThenFit([card("Bench", "Bench in Jan", 5), card("Gap", "Skills gap", 2), card("Fabric", "Demand ↑ 21%", 9), card("NET", "Demand ↑ 38%", 14), card("Down", "Demand ↓ 12%", 20), card("Flat", "Demand steady", 1)]);
  expect(order.map((o) => o.title)).toEqual(["NET", "Fabric", "Flat", "Down", "Bench", "Gap"]);
});
