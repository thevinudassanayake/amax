import { describe, expect, it } from "vitest";
import { reviewRating, shareOfVoice, winRate, type Article, type Review } from "../server/market-sums";

const firms = [{ name: "Lumen Labs", isUs: true }, { name: "Orbit", isUs: false }, { name: "Quill", isUs: false }];
const art = (i: number, names: string[], writer: Article["writer"] = "other", on = "2026-09-01"): Article => ({ id: `a${i}`, title: `Article ${i}`, site: "s", url: `https://s.test/${i}`, publishedOn: on, firms: names, writer });
const rev = (i: number, stars: number | null, writer: Review["writer"] = "other"): Review => ({ id: `r${i}`, title: `Review ${i}`, site: "s", url: `https://r.test/${i}`, postedOn: "2026-09-01", stars, writer });

describe("212 market sums", () => {
  it("AC4 win rate is 2 of 5 closed deals, 40%", () => {
    expect(winRate([{ stage: "won" }, { stage: "won" }, { stage: "lost" }, { stage: "lost" }, { stage: "lost" }])).toEqual({ won: 2, lost: 3, rate: 40 });
    expect(winRate([]).rate).toBeNull();
  });

  it("AC6 share of voice is 10 of 40 mentions, 25%, leaving out our own and a competitor's articles, and equal counts share a rank", () => {
    const ours = Array.from({ length: 10 }, (_, i) => art(i, ["Lumen Labs"]));
    const others = Array.from({ length: 30 }, (_, i) => art(100 + i, [i % 2 ? "Orbit" : "Quill"]));
    const left = [art(900, ["Lumen Labs"], "us"), art(901, ["Orbit"], "competitor"), art(902, ["Quill"], "other", "2025-01-01")];
    const r = shareOfVoice([...ours, ...others, ...left], firms, "2026-10-16");
    expect([r.share, r.ours, r.total, r.rank, r.left.map((l) => l.why)]).toEqual([25, 10, 40, 3, ["we wrote it", "a competitor wrote it on its own site", "older than 12 months"]]);
    expect(shareOfVoice([art(1, ["Lumen Labs", "Orbit"])], firms, "2026-10-16").rank).toBe(1);
  });

  it("AC7 review rating is 4.4 from 5 reviews, leaving out our own and a review with no stars", () => {
    const r = reviewRating([rev(1, 5), rev(2, 5), rev(3, 4), rev(4, 5), rev(5, 3), rev(6, 1, "us"), rev(7, null)]);
    expect([r.rating, r.count, r.left.map((l) => l.why)]).toEqual([4.4, 5, ["we wrote it", "no stars"]]);
  });
});
