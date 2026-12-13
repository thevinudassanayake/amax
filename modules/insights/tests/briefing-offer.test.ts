import { describe, expect, it } from "vitest";
import { briefingOffer } from "../pin-suggestions";

describe("211 AC-8 a briefing point's + offers its own suggestion, alone", () => {
  it("AC-8 a point with a suggestion offers it as the only suggestion; one without, or another kind, offers nothing", () => {
    const text = "Confirm go-live readiness with the team before Oct 18.";
    expect(briefingOffer({ kind: "briefing", suggestion: text })).toEqual([{ label: text, prompt: text, tool: "get_insight", exclusive: true }]);
    expect(briefingOffer({ kind: "briefing", suggestion: null })).toEqual([]);
    expect(briefingOffer({ kind: "risk", suggestion: text })).toEqual([]);
    expect(briefingOffer(null)).toEqual([]);
    expect(briefingOffer({ kind: "briefing", suggestion: "x".repeat(200) })[0].label).toHaveLength(90);
  });
});
