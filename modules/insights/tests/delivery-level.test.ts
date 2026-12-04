import { expect, it } from "vitest";
import { levelOf } from "../server/health-delivery";

it("AC3 a project is behind from 60% risk (High), tight from 30% (Medium), and on track under 30% (Low)", () => {
  for (const [percent, level] of [[72, "bad"], [60, "bad"], [50, "warn"], [30, "warn"], [29, "ok"], [13, "ok"], [0, "ok"]] as const) expect(levelOf(percent)).toBe(level);
});
