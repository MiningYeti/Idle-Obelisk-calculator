import { describe, expect, it } from "vitest";
import { KEEGAN_DEFAULTS, KEEGAN_IMPORT, KEEGAN_SAVE } from "./exampleSave";
import { compute, SITE_DEFAULTS } from "./gems";
import keeganSaveNew from "./keegan_save_new.json";
import ownerSave from "./owner_save.json";
import { importSave, parseSaveText } from "./save";
import { mergeInputs, migrateBombRecharge, STORE_SCHEMA } from "./storage";
import { encodeSettings, restoreSettings } from "./save";

function source(result: ReturnType<typeof compute>, key: string) {
  return result.sources.find((s) => s.key === key);
}

describe("KEEGAN_SAVE known results", () => {
  it("imports Black Hole 0 as lootfrogs locked", () => {
    expect(KEEGAN_IMPORT.inputs.black_hole_level).toBe(0);
    expect(KEEGAN_IMPORT.inputs.lootfrogs_unlocked).toBe(false);
    expect(KEEGAN_DEFAULTS.lootbug_buy_10x).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_relic).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_arch).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_fishing).toBe(true);
  });

  it("Load example preset turns on Keegan lootbug buys", () => {
    expect(KEEGAN_DEFAULTS.lootbug_buy_10x).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_relic).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_arch).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_fishing).toBe(true);
  });

  it("totals about 1,350.2 gems/hr with Frogger off", () => {
    const result = compute(KEEGAN_DEFAULTS);
    expect(result.total).toBeCloseTo(1350.2, 1);
    expect(source(result, "lootfrog")).toBeUndefined();
  });

  it("with Frogger fueled, Frogger bombs about 218.2/hr and lootfrogs stay hidden", () => {
    const fueled = { ...KEEGAN_DEFAULTS, frogger_fueled: true, frogger_on: true };
    const result = compute(fueled);
    expect(source(result, "frogger_bombs")?.perHour).toBeCloseTo(218.2, 1);
    expect(source(result, "lootfrog")).toBeUndefined();
  });

  it("with lootfrogs forced on, lootfrogs about 121.4/hr and total about 1,638.7", () => {
    const forced = { ...KEEGAN_DEFAULTS, frogger_fueled: true, frogger_on: true, lootfrogs_unlocked: true };
    const result = compute(forced);
    expect(source(result, "lootfrog")?.perHour).toBeCloseTo(121.4, 1);
    expect(result.total).toBeCloseTo(1638.7, 1);
  });
});

describe("10x Bomb Recharge export buff", () => {
  const saveText = JSON.stringify(keeganSaveNew);

  it("divides active 10x recharge speed back out and keeps Gem Bombs near 343.51/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    expect(report.error).toBeUndefined();
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.6455, 4);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    expect(report.found.some((line) => line.includes("divided by 10"))).toBe(true);
    expect(report.notes.some((line) => line.includes("10x Bomb Recharge buff was active"))).toBe(true);
    const imported = compute(report.inputs);
    expect(imported.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(343.51, 2);
  });

  it("with Keegan lootbug buys on, total is about 1,350.21/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    const inputs = {
      ...report.inputs,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
    expect(compute(inputs).total).toBeCloseTo(1350.21, 2);
  });
});

describe("owner save regression", () => {
  const saveText = JSON.stringify(ownerSave);

  it("imports drone states, 10x-corrected recharge, and Gem Bombs near 343.51/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    expect(report.error).toBeUndefined();
    expect(report.inputs.elixir_on).toBe(true);
    expect(report.inputs.elixir_fueled).toBe(true);
    expect(report.inputs.elixir_grade).toBe(25);
    expect(report.inputs.bomb_bear_fueled).toBe(true);
    expect(report.inputs.starburst_fueled).toBe(true);
    expect(report.inputs.frogger_fueled).toBe(false);
    expect(report.inputs.frogger_on).toBe(false);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    expect(report.inputs.lootfrogs_unlocked).toBe(false);
    expect(compute(report.inputs).sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(343.51, 2);
  });

  it("with example lootbug buys, total is about 1,350.21/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    const inputs = {
      ...report.inputs,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
    const result = compute(inputs);
    expect(result.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(343.51, 2);
    expect(result.total).toBeCloseTo(1350.21, 2);
  });
});

describe("save import parsing", () => {
  it("reads plain JSON, CSV-quoted JSON, and JSON-in-string", () => {
    const plain = parseSaveText(KEEGAN_SAVE);
    expect(plain.data?.stats?.obelisk_level).toBe(56);

    const csvQuoted = `"${KEEGAN_SAVE.replace(/"/g, '""')}"`;
    const csv = parseSaveText(csvQuoted);
    expect(csv.data?.stats?.obelisk_level).toBe(56);

    const wrapped = JSON.stringify(KEEGAN_SAVE);
    const nested = parseSaveText(wrapped);
    expect(nested.data?.stats?.obelisk_level).toBe(56);
  });

  it("only overwrites stats present in the export and keeps manual inputs", () => {
    const prev = { ...SITE_DEFAULTS, extra_gems_ph: 12.5, lootbug_buy_relic: true, skill_shard_pct: 18 };
    const report = importSave(KEEGAN_SAVE, prev);
    expect(report.error).toBeUndefined();
    expect(report.inputs.obelisk_level).toBe(56);
    expect(report.inputs.extra_gems_ph).toBe(12.5);
    expect(report.inputs.lootbug_buy_relic).toBe(true);
    expect(report.inputs.skill_shard_pct).toBe(18);
    expect(report.missing.some((m) => m.includes("Skill shard chance"))).toBe(true);
    expect(report.inputs.lootfrogs_unlocked).toBe(false);
  });
});

describe("public defaults and persistence merge", () => {
  it("uses generic SITE_DEFAULTS rather than the example save", () => {
    expect(SITE_DEFAULTS.obelisk_level).toBe(29);
    expect(SITE_DEFAULTS.game_speed).toBe(1);
    expect(SITE_DEFAULTS.lootbug_buy_relic).toBe(false);
  });

  it("restores stored inputs on top of SITE_DEFAULTS", () => {
    const merged = mergeInputs(SITE_DEFAULTS, { extra_gems_ph: 9, obelisk_level: 40 });
    expect(merged.extra_gems_ph).toBe(9);
    expect(merged.obelisk_level).toBe(40);
    expect(merged.game_speed).toBe(SITE_DEFAULTS.game_speed);
  });

  it("migrates a partial or stale localStorage payload by filling missing keys from defaults", () => {
    const merged = mergeInputs(SITE_DEFAULTS, {
      obelisk_level: 56,
      elixir_fueled: true,
      elixir_on: true,
      bomb_cycle: "sideways",
      game_speed: "fast",
      extra_unknown: 1,
    });
    expect(merged.obelisk_level).toBe(56);
    expect(merged.elixir_fueled).toBe(true);
    expect(merged.elixir_on).toBe(true);
    expect(merged.bomb_cycle).toBe(SITE_DEFAULTS.bomb_cycle);
    expect(merged.game_speed).toBe(SITE_DEFAULTS.game_speed);
    expect(merged.lootbug_buy_10x).toBe(SITE_DEFAULTS.lootbug_buy_10x);
    expect(merged.frogger_grade).toBe(SITE_DEFAULTS.frogger_grade);
  });

  it("migrates pre-fix localStorage that kept the 10x buff inside bomb recharge", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const stale = {
      ...report.inputs,
      bomb_recharge_speed: 186.45454334707208,
      gem_recharge_s: 315 / 186.45454334707208,
      cherry_recharge_s: 330 / 186.45454334707208,
      battery_recharge_s: 345 / 186.45454334707208,
      d20_recharge_s: 400 / 186.45454334707208,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
    const staleResult = compute(stale);
    expect(staleResult.sources.find((s) => s.key === "bombs")?.perHour).toBeGreaterThan(3000);
    expect(staleResult.sources.find((s) => s.key === "lootbug")?.perHour).toBeGreaterThan(1000);

    const migrated = migrateBombRecharge(stale, 1);
    expect(migrated.migrated).toBe(true);
    expect(migrated.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    const fixed = compute(migrated.inputs);
    expect(fixed.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(343.51, 2);
    expect(fixed.sources.find((s) => s.key === "lootbug")?.perHour).toBeCloseTo(-254.57, 1);
    expect(fixed.total).toBeCloseTo(1350.21, 2);
    expect(migrateBombRecharge(migrated.inputs, STORE_SCHEMA).migrated).toBe(false);
  });

  it("re-import overwrites stale 10x recharge seconds", () => {
    const stalePrev = {
      ...SITE_DEFAULTS,
      bomb_recharge_speed: 186.45454334707208,
      gem_recharge_s: 315 / 186.45454334707208,
      cherry_recharge_s: 330 / 186.45454334707208,
      battery_recharge_s: 345 / 186.45454334707208,
      d20_recharge_s: 400 / 186.45454334707208,
    };
    const report = importSave(JSON.stringify(ownerSave), stalePrev);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.6455, 4);
  });

  it("restoring an old settings code recalculates inflated bomb recharge", () => {
    const stale = {
      ...SITE_DEFAULTS,
      bomb_recharge_speed: 186.45454334707208,
      gem_recharge_s: 315 / 186.45454334707208,
      cherry_recharge_s: 330 / 186.45454334707208,
      battery_recharge_s: 345 / 186.45454334707208,
      d20_recharge_s: 400 / 186.45454334707208,
    };
    const oldCode = JSON.stringify({ iomGemsSettings: 1, inputs: stale });
    const restored = restoreSettings(JSON.parse(oldCode), SITE_DEFAULTS);
    expect(restored.error).toBeUndefined();
    expect(restored.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    const current = restoreSettings(JSON.parse(encodeSettings(SITE_DEFAULTS)), SITE_DEFAULTS);
    expect(current.inputs.gem_recharge_s).toBe(SITE_DEFAULTS.gem_recharge_s);
  });
});
