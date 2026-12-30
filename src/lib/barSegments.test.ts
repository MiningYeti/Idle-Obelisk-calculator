import { describe, expect, it } from "vitest";
import { BOOSTS } from "./boosts";
import { MIN_SEGMENT_PX, segmentWidths } from "./barSegments";

function rgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function dist(a: string, b: string) {
  const A = rgb(a);
  const B = rgb(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

describe("bar segments", () => {
  it("gives Starburst a color distinct from the other chips", () => {
    const starburst = BOOSTS.find((boost) => boost.id === "starburst")!;
    const others = [
      ...BOOSTS.filter((boost) => boost.id !== "starburst").map((boost) => boost.color),
      "#7dd3c7",
      "#9aabbc",
    ];
    expect(starburst.color).toBe("#a87888");
    for (const color of others) {
      expect(dist(starburst.color, color)).toBeGreaterThan(70);
    }
    expect(dist(starburst.color, "#f0a35e")).toBeGreaterThan(90);
    expect(dist(starburst.color, "#f0a0c0")).toBeGreaterThan(70);
    expect(dist(starburst.color, "#e879f9")).toBeGreaterThan(70);
    expect(dist(starburst.color, "#7dd3c7")).toBeGreaterThan(70);
  });

  it("raises a tiny nonzero segment to the minimum width and keeps the bar length", () => {
    const widths = segmentWidths([32.9, 7.7, 22.2, 2.9], 22);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBeCloseTo(22, 6);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(MIN_SEGMENT_PX - 1e-6);
    expect(widths[3]).toBeCloseTo(MIN_SEGMENT_PX, 6);
    expect(widths[0]).toBeLessThan((32.9 / 65.7) * 22);
  });

  it("leaves proportional widths when every share is already wide enough", () => {
    const widths = segmentWidths([50, 50], 200);
    expect(widths).toEqual([100, 100]);
  });
});
