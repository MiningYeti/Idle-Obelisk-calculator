import { describe, expect, it } from "vitest";
import { boostChipsByRow, boostOff } from "./boosts";
import { KEEGAN_DEFAULTS } from "./exampleSave";
import { compute } from "./gems";

function row(result: ReturnType<typeof compute>, key: string) {
  return result.sources.find((source) => source.key === key)?.perHour ?? 0;
}

function chip(chips: ReturnType<typeof boostChipsByRow>, rowKey: string, id: string) {
  return chips[rowKey]?.find((item) => item.id === id)?.perHour;
}

describe("boost color contributions", () => {
  it("does not change example-save totals", () => {
    expect(compute(KEEGAN_DEFAULTS).total).toBeCloseTo(984.73, 1);
  });

  it("reports example-save marginal chips from the current math", () => {
    const chips = boostChipsByRow(KEEGAN_DEFAULTS);
    const on = compute(KEEGAN_DEFAULTS);

    const elixirOff = compute(boostOff(KEEGAN_DEFAULTS, "elixir"));
    expect(chip(chips, "bombs", "elixir")).toBeCloseTo(row(on, "bombs") - row(elixirOff, "bombs"), 6);
    expect(chip(chips, "fuel", "elixir")).toBeCloseTo(row(on, "fuel") - row(elixirOff, "fuel"), 6);

    const bearOff = compute(boostOff(KEEGAN_DEFAULTS, "bear"));
    expect(chip(chips, "lootbug", "bear")).toBeCloseTo(row(on, "lootbug") - row(bearOff, "lootbug"), 6);
    expect(chip(chips, "bombs", "bear")).toBeCloseTo(row(on, "bombs") - row(bearOff, "bombs"), 6);
    expect(chip(chips, "magnet", "bear")).toBeCloseTo(row(on, "magnet") - row(bearOff, "magnet"), 6);

    const tenOff = compute(boostOff(KEEGAN_DEFAULTS, "lootbug10x"));
    expect(chip(chips, "bombs", "lootbug10x")).toBeCloseTo(row(on, "bombs") - row(tenOff, "bombs"), 6);

    const chestOff = compute(boostOff(KEEGAN_DEFAULTS, "lootbugChests"));
    expect(chip(chips, "magnet", "lootbugChests")).toBeCloseTo(row(on, "magnet") - row(chestOff, "magnet"), 6);
    expect(chip(chips, "bombs", "lootbugChests")).toBeUndefined();

    const chaosOff = compute(boostOff(KEEGAN_DEFAULTS, "chaos"));
    expect(chip(chips, "bombs", "chaos")).toBeCloseTo(row(on, "bombs") - row(chaosOff, "bombs"), 6);
    expect(chip(chips, "bombs", "chaos")).toBeCloseTo(on.info.chaosImpact, 4);

    expect(chip(chips, "bombs", "cards")).toBeUndefined();
    expect(chip(chips, "founder", "founder")).toBeUndefined();
    expect(chip(chips, "fuel", "starburst")).toBeLessThan(0);
  });

  it("adds Founder and card chips when those sources are on", () => {
    const founder = { ...KEEGAN_DEFAULTS, founder_supply_drop_on: true, founder_on: true };
    const founderChips = boostChipsByRow(founder);
    const founderOn = compute(founder);
    const founderOff = compute(boostOff(founder, "founder"));
    expect(chip(founderChips, "founder", "founder")).toBeCloseTo(row(founderOn, "founder") - row(founderOff, "founder"), 6);
    expect(chip(founderChips, "lobster", "founder")).toBeCloseTo(row(founderOn, "lobster") - row(founderOff, "lobster"), 6);
    expect(chip(founderChips, "magnet", "founder")).toBeCloseTo(row(founderOn, "magnet") - row(founderOff, "magnet"), 6);

    const cards = { ...KEEGAN_DEFAULTS, gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3 };
    const cardChips = boostChipsByRow(cards);
    const cardsOn = compute(cards);
    const cardsOff = compute(boostOff(cards, "cards"));
    expect(chip(cardChips, "bombs", "cards")).toBeCloseTo(row(cardsOn, "bombs") - row(cardsOff, "bombs"), 6);
  });
});
