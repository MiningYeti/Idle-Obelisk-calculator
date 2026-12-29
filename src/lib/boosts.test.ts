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
      expect(chips.bombs?.some((chip) => chip.id === "cards")).toBe(false);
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

  it("folds recharge cards into the Gem Bombs Base chip", () => {
    const settings = hisSettings();
    const chips = boostChipsByRow(settings);
    const base = chips.bombs?.find((chip) => chip.id === "base");
    const withoutBoosts = compute({
      ...settings,
      elixir_on: false,
      elixir_fueled: false,
      bomb_bear_fueled: false,
      bear_on_fueled_cost: false,
      lootbug_buy_10x: false,
      gem_recharge_s: settings.gem_recharge_s * 2,
      cherry_recharge_s: settings.cherry_recharge_s * 2,
      battery_recharge_s: settings.battery_recharge_s * 2,
      d20_recharge_s: settings.d20_recharge_s * 2,
    });
    expect(base?.perHour).toBeCloseTo(withoutBoosts.sources.find((source) => source.key === "bombs")!.perHour, 6);
    expect(base?.hint).toContain("recharge cards");
  });
});
