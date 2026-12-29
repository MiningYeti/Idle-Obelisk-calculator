import { describe, expect, it } from "vitest";
import { boostChipsByRow } from "./boosts";
import { KEEGAN_DEFAULTS } from "./exampleSave";
import { compute } from "./gems";

function hisSettings() {
  return {
    ...KEEGAN_DEFAULTS,
    founder_on: true,
    founder_supply_drop_on: true,
    gem_card: 3,
    cherry_card: 3,
    battery_card: 3,
    d20_card: 3,
  };
}

function chipSum(chips: ReturnType<typeof boostChipsByRow>, rowKey: string) {
  return (chips[rowKey] ?? []).reduce((sum, chip) => sum + chip.perHour, 0);
}

describe("boost chip attribution", () => {
  it("does not change example-save totals", () => {
    expect(compute(KEEGAN_DEFAULTS).total).toBeCloseTo(984.73, 1);
    expect(compute(hisSettings()).sources.find((source) => source.key === "bombs")?.perHour).toBeCloseTo(527.39, 1);
  });

  it("makes chips add up to every attributed row", () => {
    for (const settings of [KEEGAN_DEFAULTS, hisSettings()]) {
      const result = compute(settings);
      const chips = boostChipsByRow(settings);
      for (const source of result.sources) {
        const list = chips[source.key] ?? [];
        if (list.length === 0) continue;
        expect(chipSum(chips, source.key)).toBeCloseTo(source.perHour, 6);
      }
      expect(chips.bombs?.some((chip) => chip.id === "base")).toBe(true);
      expect(chips.lootbug?.some((chip) => chip.id === "other")).toBe(true);
      expect(chips.fuel?.length).toBeGreaterThan(0);
      expect(chips.founder?.some((chip) => chip.id === "founder")).not.toBe(true);
    }
  });

  it("does not put a Founder supply drop chip on the Founder supply drop row", () => {
    const chips = boostChipsByRow(hisSettings());
    expect(chips.founder ?? []).toEqual([]);
    expect(chips.lobster ?? []).toEqual([]);
  });
});
