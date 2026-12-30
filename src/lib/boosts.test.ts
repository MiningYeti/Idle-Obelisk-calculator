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
    expect(compute(KEEGAN_DEFAULTS).total).toBeCloseTo(1331.05, 1);
    expect(compute(hisSettings()).sources.find((source) => source.key === "bombs")?.perHour).toBeCloseTo(536.65, 1);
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
      expect(chips.lootbug?.some((chip) => chip.id === "base")).toBe(true);
      expect(chips.lootbug_buys?.some((chip) => chip.id === "other" && chip.label === "Base buys")).toBe(true);
      expect(chips.fuel?.length).toBeGreaterThan(0);
      expect(chips.founder?.some((chip) => chip.id === "founder")).not.toBe(true);
    }
  });

  it("splits the Founder supply drop row into crate gems and Buttery Lobster", () => {
    const settings = hisSettings();
    const chips = boostChipsByRow(settings);
    const row = compute(settings).sources.find((source) => source.key === "founder")!;
    const crates = compute({ ...settings, lobster_jackpot_on: false }).sources.find((source) => source.key === "founder")!;
    expect(compute(settings).sources.some((source) => source.key === "lobster")).toBe(false);
    expect(chips.founder?.map((chip) => chip.id)).toEqual(["base", "lobster"]);
    expect(chipSum(chips, "founder")).toBeCloseTo(row.perHour, 6);
    expect(chips.founder?.find((chip) => chip.id === "base")?.perHour).toBeCloseTo(crates.perHour, 6);
    expect(chips.founder?.find((chip) => chip.id === "lobster")?.hint).toContain("freebie bank");
    expect(boostChipsByRow({ ...settings, lobster_jackpot_on: false }).founder ?? []).toEqual([]);
    expect(compute(settings).total).toBeCloseTo(
      compute({ ...settings, lobster_jackpot_on: false }).total + (row.perHour - crates.perHour),
      6,
    );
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
    });
    expect(base?.perHour).toBeCloseTo(withoutBoosts.sources.find((source) => source.key === "bombs")!.perHour, 6);
    expect(base?.hint).toContain("recharge cards");
    expect(base?.hint).toContain("Chaos Totem");
    expect(chips.bombs?.some((chip) => chip.id === "chaos")).toBe(false);
  });

  it("keeps Freebie gems unchanged when Chaos Totem is toggled", () => {
    const on = compute(hisSettings());
    const off = compute({ ...hisSettings(), chaos_100: false });
    expect(off.sources.find((source) => source.key === "freebie")?.perHour).toBeCloseTo(on.sources.find((source) => source.key === "freebie")!.perHour, 6);
    expect(off.sources.find((source) => source.key === "bombs")!.perHour).toBeLessThan(on.sources.find((source) => source.key === "bombs")!.perHour);
  });

  it("folds the 10x buy cost into Lootbug buys and matches the worth-it net", () => {
    const settings = hisSettings();
    const chips = boostChipsByRow(settings);
    const income = compute(settings).sources.find((source) => source.key === "lootbug")!;
    const buys = compute(settings).sources.find((source) => source.key === "lootbug_buys")!;
    expect(income.perHour).toBeGreaterThan(0);
    expect(buys.perHour).toBeLessThan(0);
    expect(chips.lootbug?.some((chip) => chip.id === "lootbug10x")).toBe(false);
    expect(chips.lootbug_buys?.some((chip) => chip.id === "lootbug10x")).toBe(false);
    expect(chips.lootbug_buys?.some((chip) => chip.id === "other" && chip.label === "Base buys")).toBe(true);
    expect(chipSum(chips, "lootbug")).toBeCloseTo(income.perHour, 6);
    expect(chipSum(chips, "lootbug_buys")).toBeCloseTo(buys.perHour, 6);
    expect(income.perHour + buys.perHour).toBeCloseTo(compute(settings).info.lbGems - compute(settings).info.lbCost, 6);
    const tenX = chips.bombs?.find((chip) => chip.id === "lootbug10x");
    const buy = compute(settings).buys.find((offer) => offer.key === "lootbug_buy_10x")!;
    expect(tenX?.hint).toContain(`−${buy.costPerHour.toFixed(1)}/h`);
    expect(tenX?.hint).toContain(`${buy.netPerHour >= 0 ? "+" : "−"}${Math.abs(buy.netPerHour).toFixed(1)}/h`);
    expect(chips.bombs?.some((chip) => chip.id === "lootbug10x")).toBe(true);
  });
});
