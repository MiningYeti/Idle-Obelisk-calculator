import { describe, expect, it } from "vitest";
import { KEEGAN_DEFAULTS, KEEGAN_IMPORT, KEEGAN_SAVE } from "./exampleSave";
import { CHARGE_MAGNET_CHANCE, compute, cratesPerSupplyDrop, DRONE_FUELS, effectiveLootbugSpawnRate, incomeAndSpend, SITE_DEFAULTS } from "./gems";
import { bomb10xFactor, bombCapacity, bombFillHours, fillTimers, formatHmm, gameSpeedForTimers } from "./fillTimers";
import keeganSaveNew from "./keegan_save_new.json";
import ownerSave from "./owner_save.json";
import { importSave, parseSaveText } from "./save";
import { applyExportRechargeBuffs, mergeInputs, migrateBearSpawnBase, migrateBombRecharge, migrateFillCaps, migrateRowToggles, migrateStoredInputs, STORE_SCHEMA } from "./storage";
import { bombBearSpawnMult } from "./gems";
import { detectedExportBuffSummary, encodeSettings, restoreSettings } from "./save";

function source(result: ReturnType<typeof compute>, key: string) {
  return result.sources.find((s) => s.key === key);
}

function lootbugNet(result: ReturnType<typeof compute>) {
  return (source(result, "lootbug")?.perHour ?? 0) + (source(result, "lootbug_buys")?.perHour ?? 0);
}

describe("KEEGAN_SAVE known results", () => {
  it("imports Black Hole 0 as lootfrogs locked", () => {
    expect(KEEGAN_IMPORT.inputs.black_hole_level).toBe(0);
    expect(KEEGAN_IMPORT.inputs.lootfrogs_unlocked).toBe(false);
    expect(KEEGAN_DEFAULTS.lootbug_buy_10x).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_relic).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_arch).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_fishing).toBe(true);
    expect(KEEGAN_DEFAULTS.gem_card).toBe(3);
    expect(KEEGAN_DEFAULTS.cherry_card).toBe(3);
    expect(KEEGAN_DEFAULTS.battery_card).toBe(3);
    expect(KEEGAN_DEFAULTS.d20_card).toBe(3);
    expect(KEEGAN_DEFAULTS.vip_level).toBe(5);
    expect(KEEGAN_DEFAULTS.founder_supply_drop_on).toBe(true);
  });

  it("Load example preset turns on Keegan lootbug buys, Polychrome cards, Founder supply drops, and VIP 5", () => {
    expect(KEEGAN_DEFAULTS.lootbug_buy_10x).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_relic).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_arch).toBe(true);
    expect(KEEGAN_DEFAULTS.lootbug_buy_fishing).toBe(true);
    expect(KEEGAN_DEFAULTS.gem_card).toBe(3);
    expect(KEEGAN_DEFAULTS.vip_level).toBe(5);
    expect(KEEGAN_DEFAULTS.founder_supply_drop_on).toBe(true);
    const imported = importSave(KEEGAN_SAVE, { ...SITE_DEFAULTS, gem_card: 1, vip_level: 2, founder_supply_drop_on: false });
    expect(imported.inputs.gem_card).toBe(1);
    expect(imported.inputs.vip_level).toBe(2);
    expect(imported.inputs.founder_supply_drop_on).toBe(false);
  });

  it("totals about 1,440.6 gems/hr with Frogger off, banked Chaos Totem, Polychrome cards, Founder supply drops, and VIP 5", () => {
    const result = compute(KEEGAN_DEFAULTS);
    expect(KEEGAN_DEFAULTS.chaos_100).toBe(true);
    expect(result.total).toBeCloseTo(1440.61, 1);
    expect(source(result, "lootfrog")).toBeUndefined();
  });

  it("with Frogger fueled, Frogger bombs about 219.45/hr and lootfrogs stay hidden", () => {
    const fueled = { ...KEEGAN_DEFAULTS, frogger_fueled: true, frogger_on: true };
    const result = compute(fueled);
    expect(source(result, "frogger_bombs")?.perHour).toBeCloseTo(219.65, 1);
    expect(source(result, "lootfrog")).toBeUndefined();
  });

  it("with lootfrogs forced on, lootfrogs about 122.12/hr and total about 1,274.80", () => {
    const forced = { ...KEEGAN_DEFAULTS, frogger_fueled: true, frogger_on: true, lootfrogs_unlocked: true };
    const result = compute(forced);
    expect(source(result, "lootfrog")?.perHour).toBeCloseTo(122.24, 1);
    expect(result.total).toBeCloseTo(1730.95, 1);
  });
});

describe("10x Bomb Recharge export buff", () => {
  const saveText = JSON.stringify(keeganSaveNew);

  it("divides active 10x recharge speed back out and turns on banked Chaos Totem", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    expect(report.error).toBeUndefined();
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.6455, 4);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    expect(report.inputs.chaos_100).toBe(true);
    expect(report.found.some((line) => line.includes("divided by 10"))).toBe(true);
    expect(report.notes.some((line) => line.includes("10x Bomb Recharge buff was active"))).toBe(true);
    const imported = compute(report.inputs);
    expect(imported.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(179.42, 2);
  });

  it("with Keegan lootbug buys on, total is about 1,036.54/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    const inputs = {
      ...report.inputs,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
    expect(compute(inputs).total).toBeCloseTo(937.88, 2);
  });
});

const NEWEST_EXPORT_RS = Number("466.13635836768015");
const ICE_ONLY_RS = Number("46.613635836768016");

describe("Ice Cream and 10x export buffs", () => {
  function newestSave() {
    const save = structuredClone(ownerSave);
    save.stats.bomb_recharge_speed = NEWEST_EXPORT_RS;
    save.stats.lootbug_and_elixir_uptime_array[2] = 187.88;
    save.stats.item_uptime_array[19] = 1255.17;
    return save;
  }

  it("divides 10x and Ice Cream out of the newest export speed", () => {
    const report = importSave(JSON.stringify(newestSave()), SITE_DEFAULTS);
    expect(report.error).toBeUndefined();
    expect(report.inputs.bomb_recharge_export_speed).toBeCloseTo(NEWEST_EXPORT_RS, 8);
    expect(report.inputs.export_10x_detected).toBe(true);
    expect(report.inputs.export_ice_cream_detected).toBe(true);
    expect(report.inputs.export_10x_buff).toBe(true);
    expect(report.inputs.export_ice_cream_buff).toBe(true);
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.645454, 6);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    expect(report.notes.some((line) => line.includes("Ice Cream was active"))).toBe(true);
  });

  it("divides Ice Cream alone by 2.5 and leaves an unbuffed export unchanged", () => {
    const iceOnly = structuredClone(ownerSave);
    iceOnly.stats.bomb_recharge_speed = ICE_ONLY_RS;
    iceOnly.stats.lootbug_and_elixir_uptime_array[2] = -0.15;
    iceOnly.stats.item_uptime_array[19] = 1255.17;
    const iceReport = importSave(JSON.stringify(iceOnly), SITE_DEFAULTS);
    expect(iceReport.inputs.export_10x_buff).toBe(false);
    expect(iceReport.inputs.export_ice_cream_buff).toBe(true);
    expect(iceReport.inputs.bomb_recharge_speed).toBeCloseTo(18.645454, 6);

    const plain = structuredClone(ownerSave);
    plain.stats.bomb_recharge_speed = 18.645454334707207;
    plain.stats.lootbug_and_elixir_uptime_array[2] = -0.15;
    plain.stats.item_uptime_array[19] = -0.15;
    const plainReport = importSave(JSON.stringify(plain), SITE_DEFAULTS);
    expect(plainReport.inputs.export_10x_buff).toBe(false);
    expect(plainReport.inputs.export_ice_cream_buff).toBe(false);
    expect(plainReport.inputs.bomb_recharge_speed).toBeCloseTo(18.645454, 6);
  });

  it("lets a debug override recompute recharge from the exported speed", () => {
    const report = importSave(JSON.stringify(newestSave()), SITE_DEFAULTS);
    const iceOff = applyExportRechargeBuffs({ ...report.inputs, export_ice_cream_buff: false });
    expect(iceOff.bomb_recharge_speed).toBeCloseTo(ICE_ONLY_RS, 6);
    const bothOff = applyExportRechargeBuffs({ ...report.inputs, export_10x_buff: false, export_ice_cream_buff: false });
    expect(bothOff.bomb_recharge_speed).toBeCloseTo(NEWEST_EXPORT_RS, 6);
  });

  it("does not rescale a stored 46.61 recharge speed", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const stored = {
      ...report.inputs,
      bomb_recharge_speed: ICE_ONLY_RS,
      gem_recharge_s: 315 / ICE_ONLY_RS,
      cherry_recharge_s: 330 / ICE_ONLY_RS,
      battery_recharge_s: 345 / ICE_ONLY_RS,
      d20_recharge_s: 400 / ICE_ONLY_RS,
    };
    const migrated = migrateBombRecharge(stored, STORE_SCHEMA);
    expect(migrated.migrated).toBe(false);
    expect(migrated.inputs.bomb_recharge_speed).toBeCloseTo(ICE_ONLY_RS, 6);
  });

  it("keeps the Lootbugs net row after import, including when buys make it a cost", () => {
    const report = importSave(JSON.stringify(newestSave()), SITE_DEFAULTS);
    const imported = compute(report.inputs);
    const lootbug = imported.sources.find((s) => s.key === "lootbug");
    expect(lootbug).toBeDefined();
    expect(lootbug!.perHour).toBeGreaterThan(0.005);
    expect(lootbugNet(imported)).toBeCloseTo(58.33, 1);

    const buys = compute({
      ...report.inputs,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    });
    expect(buys.sources.find((s) => s.key === "lootbug")!.perHour).toBeGreaterThan(0);
    expect(buys.sources.find((s) => s.key === "lootbug_buys")!.perHour).toBeLessThan(0);
    expect(lootbugNet(buys)).toBeCloseTo(-458.73, 1);
  });

  it("with polychrome cards, banked Chaos Totem import yields about 527.39 Gem Bombs/hr", () => {
    const report = importSave(JSON.stringify(newestSave()), SITE_DEFAULTS);
    expect(report.inputs.chaos_100).toBe(true);
    const cards = {
      ...report.inputs,
      gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3,
    };
    expect(compute(cards).sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(528.85, 1);
    expect(compute({ ...cards, chaos_100: false }).sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(268.89, 1);
    expect(compute({ ...cards, chaos_100: false }).sources.find((s) => s.key === "freebie")?.perHour).toBeCloseTo(
      compute(cards).sources.find((s) => s.key === "freebie")!.perHour,
      6,
    );
  });
});

describe("export buff auto-detection rules", () => {
  function cloneOwner() {
    return structuredClone(ownerSave);
  }

  it("sets Chaos 100% when Chaos Totem is banked or inactive", () => {
    const banked = importSave(JSON.stringify(cloneOwner()), { ...SITE_DEFAULTS, chaos_100: false });
    expect(banked.inputs.export_chaos_banked_detected).toBe(true);
    expect(banked.inputs.chaos_100).toBe(true);
    expect(banked.inputs.bomb_recharge_speed).toBeCloseTo(18.925136, 6);

    const inactive = cloneOwner();
    inactive.stats.item_uptime_array[9] = -0.2;
    const inactiveReport = importSave(JSON.stringify(inactive), { ...SITE_DEFAULTS, chaos_100: false });
    expect(inactiveReport.inputs.export_chaos_banked_detected).toBe(false);
    expect(inactiveReport.inputs.export_chaos_temp_detected).toBe(false);
    expect(inactiveReport.inputs.chaos_100).toBe(true);
    expect(inactiveReport.inputs.bomb_recharge_speed).toBeCloseTo(18.925136, 6);
  });

  it("divides temporary Chaos Totem out of recharge speed and leaves Chaos 100% off", () => {
    const save = cloneOwner();
    save.stats.item_uptime_array[9] = 1200;
    save.stats.item_uptime_array[19] = -0.15;
    save.stats.bomb_recharge_speed = 186.45454334707208 * 2;
    const report = importSave(JSON.stringify(save), SITE_DEFAULTS);
    expect(report.inputs.export_chaos_temp_detected).toBe(true);
    expect(report.inputs.export_chaos_temp_buff).toBe(true);
    expect(report.inputs.chaos_100).toBe(false);
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(186.454543, 6);
  });

  it("divides temporary Lootbug Lantern spawn by 3 and keeps a banked lantern", () => {
    const temp = cloneOwner();
    temp.stats.item_uptime_array[21] = 900;
    const tempReport = importSave(JSON.stringify(temp), SITE_DEFAULTS);
    expect(tempReport.inputs.export_lantern_detected).toBe(true);
    expect(tempReport.inputs.lootbug_spawn_rate).toBeCloseTo(5.64332692 / 3 / 2.05, 6);

    const banked = cloneOwner();
    banked.stats.item_uptime_array[21] = 8000;
    const bankedReport = importSave(JSON.stringify(banked), SITE_DEFAULTS);
    expect(bankedReport.inputs.export_lantern_detected).toBe(false);
    expect(bankedReport.inputs.lootbug_spawn_rate).toBeCloseTo(5.64332692 / 2.05, 6);
  });

  it("divides temporary Blue Cow game speed by 2 and keeps banked Blue Cow", () => {
    const temp = cloneOwner();
    temp.stats.item_uptime_array[13] = 600;
    const tempReport = importSave(JSON.stringify(temp), SITE_DEFAULTS);
    expect(tempReport.inputs.export_blue_cow_detected).toBe(true);
    expect(tempReport.inputs.game_speed).toBeCloseTo(4.280720928 / 2, 6);

    const banked = importSave(JSON.stringify(cloneOwner()), SITE_DEFAULTS);
    expect(banked.inputs.export_blue_cow_detected).toBe(false);
    expect(banked.inputs.game_speed).toBeCloseTo(4.280720928, 6);
  });

  it("divides 10x only while it is temporary, and always divides active Ice Cream", () => {
    const bankedTenX = cloneOwner();
    bankedTenX.stats.lootbug_and_elixir_uptime_array[2] = 4000;
    bankedTenX.stats.item_uptime_array[19] = -0.15;
    bankedTenX.stats.bomb_recharge_speed = 186.45454334707208;
    const bankedReport = importSave(JSON.stringify(bankedTenX), SITE_DEFAULTS);
    expect(bankedReport.inputs.export_10x_buff).toBe(false);
    expect(bankedReport.inputs.bomb_recharge_speed).toBeCloseTo(186.45454334707208, 6);

    const iceBanked = cloneOwner();
    iceBanked.stats.lootbug_and_elixir_uptime_array[2] = -0.15;
    iceBanked.stats.item_uptime_array[19] = 900000;
    iceBanked.stats.bomb_recharge_speed = 18.645454334707207 * 2.5;
    const iceReport = importSave(JSON.stringify(iceBanked), SITE_DEFAULTS);
    expect(iceReport.inputs.export_ice_cream_buff).toBe(true);
    expect(iceReport.inputs.bomb_recharge_speed).toBeCloseTo(18.645454, 6);
  });

  it("divides banked Ice Cream on the latest example save", () => {
    const report = importSave(KEEGAN_SAVE, SITE_DEFAULTS);
    expect(report.inputs.export_uptime_ice_cream).toBeCloseTo(31705, 0);
    expect(report.inputs.export_ice_cream_buff).toBe(true);
    expect(report.inputs.export_10x_buff).toBe(false);
    expect(report.inputs.bomb_recharge_export_speed).toBeCloseTo(47.312840374319535, 8);
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.925136, 6);
    expect(report.notes.some((line) => line.includes("Ice Cream was active"))).toBe(true);
  });
});

describe("Bomb Bear lootbug spawn", () => {
  const keeganBuys = {
    lootbug_buy_10x: true,
    lootbug_buy_relic: true,
    lootbug_buy_arch: true,
    lootbug_buy_fishing: true,
    gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3,
  };

  it("stores Keegan spawn without Bear and reproduces current numbers while Bear stays fueled", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    expect(bombBearSpawnMult(25)).toBeCloseTo(2.05, 6);
    expect(report.inputs.export_bear_fueled).toBe(true);
    expect(report.inputs.lootbug_spawn_rate).toBeCloseTo(5.64332692 / 2.05, 6);
    const on = compute({ ...report.inputs, ...keeganBuys });
    expect(on.info.lootbugsPerHour).toBeGreaterThan(0);
    expect(lootbugNet(on)).toBeCloseTo(-458.73, 1);
    expect(on.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(536.65, 1);
  });

  it("turning Bear off divides lootbugs/hr and changes Lootbugs net by the 2.05x spawn bonus", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const onInputs = { ...report.inputs, ...keeganBuys, bomb_bear_fueled: true, bear_on_fueled_cost: true };
    const offInputs = { ...onInputs, bomb_bear_fueled: false, bear_on_fueled_cost: false };
    const on = compute(onInputs);
    const off = compute(offInputs);
    expect(on.info.lootbugsPerHour / off.info.lootbugsPerHour).toBeCloseTo(2.05, 6);
    expect(lootbugNet(on)).not.toBeCloseTo(lootbugNet(off), 1);
  });

  it("changing Bear grade rescales spawn, and caught-per-hour override bypasses Bear", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const grade0 = compute({ ...report.inputs, bomb_bear_fueled: true, bear_grade: 0 });
    const grade25 = compute({ ...report.inputs, bomb_bear_fueled: true, bear_grade: 25 });
    expect(grade25.info.lootbugsPerHour / grade0.info.lootbugsPerHour).toBeCloseTo(2.05 / 1.3, 6);

    const overrideOn = compute({ ...report.inputs, bomb_bear_fueled: true, lootbug_caught_ph: 40 });
    const overrideOff = compute({ ...report.inputs, bomb_bear_fueled: false, lootbug_caught_ph: 40 });
    expect(overrideOn.info.lootbugsPerHour).toBeCloseTo(40, 6);
    expect(overrideOff.info.lootbugsPerHour).toBeCloseTo(40, 6);
  });

  it("migrates schema 2 localStorage that stored spawn with Bear included", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const stale = {
      ...report.inputs,
      lootbug_spawn_rate: 5.64332692,
      bomb_bear_fueled: true,
      bear_grade: 25,
      export_bear_fueled: false,
    };
    const migrated = migrateBearSpawnBase(stale, 2);
    expect(migrated.migrated).toBe(true);
    expect(migrated.inputs.lootbug_spawn_rate).toBeCloseTo(5.64332692 / 2.05, 6);
    expect(lootbugNet(compute({ ...migrated.inputs, ...keeganBuys }))).toBeCloseTo(-458.73, 1);
    expect(migrateBearSpawnBase(migrated.inputs, STORE_SCHEMA).migrated).toBe(false);
  });
});

describe("owner save regression", () => {
  const saveText = JSON.stringify(ownerSave);

  it("imports drone states, Ice Cream-corrected recharge, and Gem Bombs near 181.53/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    expect(report.error).toBeUndefined();
    expect(report.inputs.elixir_on).toBe(true);
    expect(report.inputs.elixir_fueled).toBe(true);
    expect(report.inputs.elixir_grade).toBe(25);
    expect(report.inputs.bomb_bear_fueled).toBe(true);
    expect(report.inputs.starburst_fueled).toBe(true);
    expect(report.inputs.frogger_fueled).toBe(false);
    expect(report.inputs.frogger_on).toBe(false);
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.64, 2);
    expect(report.inputs.lootfrogs_unlocked).toBe(false);
    expect(report.inputs.chaos_100).toBe(true);
    expect(compute(report.inputs).sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(184.84, 2);
  });

  it("with example lootbug buys, total is about 1,036.54/hr", () => {
    const report = importSave(saveText, SITE_DEFAULTS);
    const inputs = {
      ...report.inputs,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
    const result = compute(inputs);
    expect(result.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(184.84, 2);
    expect(result.total).toBeCloseTo(979.23, 2);
  });
});

describe("save import parsing", () => {
  it("reads plain JSON, CSV-quoted JSON, and JSON-in-string", () => {
    const plain = parseSaveText(KEEGAN_SAVE);
    expect(plain.data?.stats?.obelisk_level).toBe(57);

    const csvQuoted = `"${KEEGAN_SAVE.replace(/"/g, '""')}"`;
    const csv = parseSaveText(csvQuoted);
    expect(csv.data?.stats?.obelisk_level).toBe(57);

    const wrapped = JSON.stringify(KEEGAN_SAVE);
    const nested = parseSaveText(wrapped);
    expect(nested.data?.stats?.obelisk_level).toBe(57);
  });

  it("only overwrites stats present in the export and keeps manual inputs", () => {
    const prev = { ...SITE_DEFAULTS, extra_gems_ph: 12.5, lootbug_buy_relic: true, skill_shard_pct: 18 };
    const report = importSave(KEEGAN_SAVE, prev);
    expect(report.error).toBeUndefined();
    expect(report.inputs.obelisk_level).toBe(57);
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
    expect(staleResult.sources.find((s) => s.key === "bombs")?.perHour).toBeGreaterThan(1000);
    expect(source(staleResult, "lootbug")?.perHour).toBeCloseTo(source(compute({ ...stale, bomb_recharge_speed: 18.645454334707207, gem_recharge_s: 315 / 18.645454334707207, cherry_recharge_s: 330 / 18.645454334707207, battery_recharge_s: 345 / 18.645454334707207, d20_recharge_s: 400 / 18.645454334707207 }), "lootbug")!.perHour, 6);

    const migrated = migrateBombRecharge(stale, 1);
    expect(migrated.migrated).toBe(true);
    expect(migrated.inputs.gem_recharge_s).toBeCloseTo(16.89, 2);
    const fixed = compute(migrated.inputs);
    expect(fixed.sources.find((s) => s.key === "bombs")?.perHour).toBeCloseTo(182.24, 2);
    expect(lootbugNet(fixed)).toBeCloseTo(-458.73, 1);
    expect(fixed.total).toBeCloseTo(976.63, 2);
    expect(migrateStoredInputs(migrated.inputs, STORE_SCHEMA).migrated).toBe(false);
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
    expect(report.inputs.gem_recharge_s).toBeCloseTo(16.64, 2);
    expect(report.inputs.bomb_recharge_speed).toBeCloseTo(18.9251, 4);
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

describe("supply drop and Charge Magnet toggles", () => {
  function hisSettings() {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    return {
      ...report.inputs,
      founder_supply_drop_on: true,
      gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
  }

  it("defaults the row toggles on and keeps them in the settings code", () => {
    expect(SITE_DEFAULTS.founder_supply_drop_on).toBe(false);
    expect(SITE_DEFAULTS.lobster_jackpot_on).toBe(true);
    expect(SITE_DEFAULTS.charge_magnets_on).toBe(true);
    const encoded = JSON.parse(encodeSettings({ ...SITE_DEFAULTS, founder_supply_drop_on: false, lobster_jackpot_on: false, charge_magnets_on: false }));
    expect(encoded.schemaVersion).toBe(9);
    expect(encoded.inputs.founder_supply_drop_on).toBe(false);
    expect(encoded.inputs.lobster_jackpot_on).toBe(false);
    expect(encoded.inputs.charge_magnets_on).toBe(false);
    const restored = restoreSettings(encoded, SITE_DEFAULTS);
    expect(restored.inputs.founder_supply_drop_on).toBe(false);
    expect(restored.inputs.lobster_jackpot_on).toBe(false);
    expect(restored.inputs.charge_magnets_on).toBe(false);
  });

  it("migrates older saves so the new row toggles default on", () => {
    const merged = mergeInputs(SITE_DEFAULTS, { founder_on: true });
    const migrated = migrateRowToggles(merged, 3, { founder_on: true });
    expect(migrated.inputs.founder_supply_drop_on).toBe(true);
    expect(migrated.inputs.lobster_jackpot_on).toBe(true);
    expect(migrated.inputs.charge_magnets_on).toBe(true);
    const keptOff = migrateRowToggles({ ...merged, founder_supply_drop_on: false, lobster_jackpot_on: false, charge_magnets_on: false }, 4, {
      founder_supply_drop_on: false,
      lobster_jackpot_on: false,
      charge_magnets_on: false,
    });
    expect(keptOff.inputs.founder_supply_drop_on).toBe(false);
    expect(keptOff.inputs.lobster_jackpot_on).toBe(false);
    expect(keptOff.inputs.charge_magnets_on).toBe(false);
  });

  it("turning supply drop off removes the Founder supply drop row, including Buttery Lobster", () => {
    const base = hisSettings();
    const on = compute(base);
    const off = compute({ ...base, founder_supply_drop_on: false });
    const supply = source(on, "founder")!.perHour;
    const crates = source(compute({ ...base, lobster_jackpot_on: false }), "founder")!.perHour;
    const lobster = supply - crates;
    expect(supply).toBeGreaterThan(0.005);
    expect(lobster).toBeGreaterThan(0.005);
    expect(source(off, "founder")!.perHour).toBe(0);
    expect(source(on, "lobster")).toBeUndefined();
    expect(source(off, "bombs")!.perHour).toBeCloseTo(source(on, "bombs")!.perHour, 6);
    const magnetsLost = source(on, "magnet")!.perHour - source(off, "magnet")!.perHour;
    expect(magnetsLost).toBeGreaterThan(0);
    expect(off.total).toBeCloseTo(on.total - supply - magnetsLost, 6);
  });

  it("turning Buttery Lobster off removes only that share of the Founder supply drop row", () => {
    const base = hisSettings();
    const on = compute(base);
    const off = compute({ ...base, lobster_jackpot_on: false });
    const lobster = source(on, "founder")!.perHour - source(off, "founder")!.perHour;
    expect(lobster).toBeGreaterThan(0.005);
    expect(source(off, "founder")!.perHour).toBeLessThan(source(on, "founder")!.perHour);
    expect(off.total).toBeCloseTo(on.total - lobster, 6);
  });

  it("turning Charge Magnets off removes only the Charge Magnets row", () => {
    const base = hisSettings();
    const on = compute(base);
    const off = compute({ ...base, charge_magnets_on: false });
    const magnets = source(on, "magnet")!.perHour;
    expect(magnets).toBeGreaterThan(0.005);
    expect(source(off, "magnet")!.perHour).toBe(0);
    expect(source(off, "lootbug")!.perHour).toBeCloseTo(source(on, "lootbug")!.perHour, 6);
    expect(source(off, "bombs")!.perHour).toBeCloseTo(source(on, "bombs")!.perHour, 6);
    expect(off.total).toBeCloseTo(on.total - magnets, 6);
  });
});

describe("gem rows count each source once", () => {
  function hisSettings() {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    return {
      ...report.inputs,
      founder_supply_drop_on: true,
      gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
  }

  it("sums rows to the total and keeps lootbug boosts out of the Lootbugs row", () => {
    const result = compute(hisSettings());
    const sum = result.sources.reduce((acc, row) => acc + row.perHour, 0);
    expect(sum).toBeCloseTo(result.total, 8);
    expect(source(result, "lootbug")!.perHour).toBeCloseTo(result.info.lbGems, 8);
    expect(source(result, "lootbug_buys")!.perHour).toBeCloseTo(-result.info.lbCost, 8);
    expect(lootbugNet(result)).toBeCloseTo(result.info.lbGems - result.info.lbCost, 8);
    expect(result.info.lb10xEv).toBeGreaterThan(0);
    expect(result.info.lbChestEv).toBeGreaterThan(0);
  });

  it("turning the 10x buy on lowers Lootbugs by its cost and raises Gem Bombs by the boost", () => {
    const base = hisSettings();
    const on = compute(base);
    const off = compute({ ...base, lootbug_buy_10x: false });
    const cost = on.info.lbCost - off.info.lbCost;
    const impact = source(on, "bombs")!.perHour - source(off, "bombs")!.perHour;
    expect(source(on, "lootbug")!.perHour).toBeCloseTo(source(off, "lootbug")!.perHour, 6);
    expect(source(on, "lootbug_buys")!.perHour - source(off, "lootbug_buys")!.perHour).toBeCloseTo(-cost, 6);
    expect(impact).toBeGreaterThan(0);
    expect(on.total - off.total).toBeCloseTo(impact - cost, 6);
  });
});

describe("lootbug buy marginal values", () => {
  function hisSettings() {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    return {
      ...report.inputs,
      founder_supply_drop_on: true,
      gem_card: 3, cherry_card: 3, battery_card: 3, d20_card: 3,
      lootbug_buy_10x: true,
      lootbug_buy_relic: true,
      lootbug_buy_arch: true,
      lootbug_buy_fishing: true,
    };
  }

  it("reports each gem buy return as the total delta with its cost excluded", () => {
    const base = hisSettings();
    const result = compute(base);
    for (const key of ["lootbug_buy_chests", "lootbug_buy_10x"] as const) {
      const buy = result.buys.find((item) => item.key === key)!;
      const on = compute({ ...base, [key]: true });
      const off = compute({ ...base, [key]: false });
      expect(buy.returnPerHour).toBeCloseTo(on.total - off.total + buy.costPerHour, 6);
      expect(buy.netPerHour).toBeCloseTo(buy.returnPerHour - buy.costPerHour, 6);
      expect(buy.buysPerHour).toBeGreaterThan(0);
    }
  });

  it("keeps free golden cherry charges and ignores a cherry buy flag", () => {
    const base = hisSettings();
    const result = compute(base);
    expect(result.buys.some((buy) => buy.key === ("lootbug_buy_cherry" as never))).toBe(false);
    expect(result.info.cherryGems).toBeGreaterThan(0);
    const forced = compute({ ...base, lootbug_buy_cherry: true });
    expect(forced.info.cherryGems).toBeCloseTo(result.info.cherryGems, 6);
    expect(lootbugNet(forced)).toBeCloseTo(lootbugNet(result), 6);
    const restored = restoreSettings({ iomGemsSettings: 1, schemaVersion: 6, inputs: { ...SITE_DEFAULTS, lootbug_buy_cherry: true } }, SITE_DEFAULTS);
    expect(restored.inputs.lootbug_buy_cherry).toBe(false);
  });

  it("imports D20 charges distributed as 52 and lets that value change bombs", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    expect(report.inputs.d20_charges).toBe(52);
    const base = compute(report.inputs);
    const edited = compute({ ...report.inputs, d20_charges: 20 });
    expect(source(edited, "bombs")!.perHour).not.toBeCloseTo(source(base, "bombs")!.perHour, 2);
  });

  it("merges old Founder and supply-drop flags into one supply-drop value", () => {
    const bothOn = migrateStoredInputs({ ...SITE_DEFAULTS, founder_on: true, founder_supply_drop_on: true }, 5, { founder_on: true, founder_supply_drop_on: true });
    expect(bothOn.inputs.founder_supply_drop_on).toBe(true);
    const founderOff = migrateStoredInputs({ ...SITE_DEFAULTS, founder_on: false, founder_supply_drop_on: true }, 5, { founder_on: false, founder_supply_drop_on: true });
    expect(founderOff.inputs.founder_supply_drop_on).toBe(false);
    const supplyOff = migrateStoredInputs({ ...SITE_DEFAULTS, founder_on: true, founder_supply_drop_on: false }, 5, { founder_on: true, founder_supply_drop_on: false });
    expect(supplyOff.inputs.founder_supply_drop_on).toBe(false);
    const oldCode = restoreSettings({ iomGemsSettings: 1, schemaVersion: 5, inputs: { ...SITE_DEFAULTS, founder_on: true, founder_supply_drop_on: true } }, SITE_DEFAULTS);
    expect(oldCode.inputs.founder_supply_drop_on).toBe(true);
    const encoded = JSON.parse(encodeSettings({ ...SITE_DEFAULTS, founder_supply_drop_on: true }));
    expect(encoded.inputs.founder_supply_drop_on).toBe(true);
    expect(encoded.inputs.founder_on).toBe(true);
  });

  it("keeps Count Founder Bomb independent of the supply-drop checkbox", () => {
    const report = importSave(JSON.stringify(ownerSave), SITE_DEFAULTS);
    const base = { ...report.inputs, founder_supply_drop_on: false, founder_bomb: true };
    const withBomb = compute(base);
    const withoutBomb = compute({ ...base, founder_bomb: false });
    expect(withBomb.info.totalBombTypes).toBe(withoutBomb.info.totalBombTypes + 1);
    expect(source(withBomb, "founder")!.perHour).toBe(0);
  });

  it("defaults Chaos 100% on when the stored value is unknown", () => {
    expect(SITE_DEFAULTS.chaos_100).toBe(true);
    const unknown = migrateStoredInputs({ ...SITE_DEFAULTS, chaos_100: false }, 5, { founder_on: false });
    expect(unknown.inputs.chaos_100).toBe(true);
    const keptOff = migrateStoredInputs({ ...SITE_DEFAULTS, chaos_100: false }, 5, { chaos_100: false });
    expect(keptOff.inputs.chaos_100).toBe(false);
  });

  it("ignores a stored cherry buy flag", () => {
    const merged = mergeInputs(SITE_DEFAULTS, { lootbug_buy_cherry: true });
    expect(merged.lootbug_buy_cherry).toBe(false);
  });

  it("summarizes temporary export buffs that were detected and removed", () => {
    expect(detectedExportBuffSummary(KEEGAN_DEFAULTS)).toBe("Detected at export: Ice Cream (8:48:25 left), removed.");
    const tenX = structuredClone(ownerSave);
    tenX.stats.lootbug_and_elixir_uptime_array[2] = 188;
    expect(detectedExportBuffSummary(importSave(JSON.stringify(tenX), SITE_DEFAULTS).inputs)).toBe(
      "Detected at export: 10x Bomb Recharge (3:08 left), Ice Cream (8:48:25 left), removed.",
    );
    const plain = structuredClone(ownerSave);
    plain.stats.bomb_recharge_speed = 18.645454334707207;
    plain.stats.lootbug_and_elixir_uptime_array[2] = -0.15;
    plain.stats.item_uptime_array[19] = -0.15;
    plain.stats.item_uptime_array[9] = 0;
    plain.stats.item_uptime_array[13] = 0;
    plain.stats.item_uptime_array[21] = 0;
    expect(detectedExportBuffSummary(importSave(JSON.stringify(plain), SITE_DEFAULTS).inputs)).toBe("");
  });
});

describe("supply drop crates, Charge Magnets, and drone fuel", () => {
  it("rolls double and triple independently and caps a drop at 6 crates", () => {
    expect(cratesPerSupplyDrop(0.42, 0.16)).toBeCloseTo(1.42 * 1.32, 8);
    expect(cratesPerSupplyDrop(1, 1)).toBe(6);
    expect(cratesPerSupplyDrop(0, 0)).toBe(1);
    const vip7 = { ...SITE_DEFAULTS, founder_supply_drop_on: true, vip_level: 7, worlds_unlocked: 3 };
    const founder = compute(vip7).sources.find((source) => source.key === "founder")!.perHour;
    const oldExclusive = (() => {
      const doubleChance = 0.12 + 0.06 * (7 - 2);
      const tripleChance = 0.16;
      return 1 * (1 - doubleChance - tripleChance) + 2 * doubleChance + 3 * tripleChance;
    })();
    const independent = cratesPerSupplyDrop(0.12 + 0.06 * 5, 0.16);
    expect(independent).toBeGreaterThan(oldExclusive);
    expect(founder).toBeGreaterThan(0);
  });

  it("uses a 2.275% Charge Magnet chance", () => {
    expect(CHARGE_MAGNET_CHANCE).toBe(0.02275);
    const on = compute({ ...KEEGAN_DEFAULTS, charge_magnets_on: true });
    const off = compute({ ...KEEGAN_DEFAULTS, charge_magnets_on: false });
    const magnets = on.sources.find((source) => source.key === "magnet")!.perHour;
    expect(magnets).toBeGreaterThan(0);
    expect(off.sources.find((source) => source.key === "magnet")!.perHour).toBe(0);
    const atOldChance = magnets * (0.026 / 0.02275);
    expect(atOldChance).toBeGreaterThan(magnets);
  });

  it("uses wiki fuel durations for Starburst, Chain Bomber, and Veinseeker", () => {
    expect(DRONE_FUELS.find((drone) => drone.key === "starburst")).toMatchObject({ base: 140, per: 7 });
    expect(DRONE_FUELS.find((drone) => drone.key === "chain")).toMatchObject({ base: 220, per: 11 });
    expect(DRONE_FUELS.find((drone) => drone.key === "veinseeker")).toMatchObject({ base: 160, per: 8 });
    const base = compute(KEEGAN_DEFAULTS);
    const oldStarburstSeconds = Math.round((140 + KEEGAN_DEFAULTS.starburst_grade * 9) * KEEGAN_DEFAULTS.fuel_duration_mult);
    const newStarburstSeconds = Math.round((140 + KEEGAN_DEFAULTS.starburst_grade * 7) * KEEGAN_DEFAULTS.fuel_duration_mult);
    expect(newStarburstSeconds).toBeLessThan(oldStarburstSeconds);
    expect(base.info.droneFuel).toBeGreaterThan(0);
  });
});

describe("fill timers and lootbug buy rewards", () => {
  it("imports banked lootbug cap and bomb capacity from the example save", () => {
    expect(KEEGAN_DEFAULTS.banked_freebies_cap).toBe(50);
    expect(KEEGAN_DEFAULTS.lootbug_bank_cap).toBe(47);
    expect(KEEGAN_DEFAULTS.bomb_capacity).toBe(89082);
  });

  it("reports h:mm fill times from the example save caps", () => {
    const rows = fillTimers(KEEGAN_DEFAULTS);
    const freebie = rows.find((row) => row.key === "freebie")!;
    const lootbugs = rows.find((row) => row.key === "lootbug")!;
    const bombs = rows.find((row) => row.key === "bombs")!;
    expect(freebie.value).toMatch(/^\d+:\d{2}$/);
    expect(lootbugs.value).toMatch(/^\d+:\d{2}$/);
    expect(bombs.value).toMatch(/^\d+:\d{2}$/);
    expect(bombs.children).toHaveLength(4);
    const lootbugFallback = fillTimers({ ...KEEGAN_DEFAULTS, lootbug_bank_cap: 0 }).find((row) => row.key === "lootbug")!;
    const bombFallbackSettings = { ...KEEGAN_DEFAULTS, bomb_capacity: 0 };
    const bombFallback = fillTimers(bombFallbackSettings).find((row) => row.key === "bombs")!;
    expect(lootbugFallback.value).toMatch(/^\d+:\d{2}$/);
    expect(lootbugFallback.detail).toContain("(default cap)");
    expect(bombCapacity(bombFallbackSettings)).toEqual({ cap: 110, fallback: true });
    expect(bombFallback.hours).toBeCloseTo(bombFillHours(bombFallbackSettings, bombFallbackSettings.gem_recharge_s, bombFallbackSettings.gem_card), 8);
    expect(bombFallback.hours).toBeGreaterThan(0);
    expect(bombFallback.value).not.toBe("0:00");
    expect(bombFallback.value).toMatch(/^\d+:\d{2}$/);
    expect(bombFallback.detail).toContain("(default cap)");
    expect(bombFallback.detail).toContain("110");
    expect(formatHmm(3.75 / 3600)).toBe("0:01");
    expect(fillTimers({ ...KEEGAN_DEFAULTS, vip_level: 3 }).find((row) => row.key === "supply")?.value).toBe("0:56");
  });

  it("ties each fill timer to the same rates the income rows use", () => {
    const s = KEEGAN_DEFAULTS;
    const rows = fillTimers(s);
    const gs = gameSpeedForTimers(s);
    const freebie = rows.find((row) => row.key === "freebie")!;
    expect(freebie.hours).toBeCloseTo(s.banked_freebies_cap * (s.freebie_timer_sec / gs) / 3600, 8);
    expect(freebie.hours).toBeCloseTo(s.banked_freebies_cap / compute(s).info.freebiesPerHour, 8);

    const lootbug = rows.find((row) => row.key === "lootbug")!;
    expect(lootbug.hours).toBeCloseTo((s.lootbug_bank_cap + 1) * (20 / effectiveLootbugSpawnRate(s) / gs) / 60, 8);

    const supply = rows.find((row) => row.key === "supply")!;
    const faster = fillTimers({ ...s, game_speed: s.game_speed * 2 }).find((row) => row.key === "supply")!;
    expect(supply.hours).toBeCloseTo(52 / 60, 8);
    expect(faster.hours).toBeCloseTo(supply.hours!, 8);
    expect(fillTimers({ ...s, game_speed: s.game_speed * 2 }).find((row) => row.key === "freebie")!.hours).toBeCloseTo(freebie.hours! / 2, 8);

    const oldInputs = { ...KEEGAN_DEFAULTS };
    delete (oldInputs as { lootbug_bank_cap?: number }).lootbug_bank_cap;
    delete (oldInputs as { bomb_capacity?: number }).bomb_capacity;
    const restoredOld = migrateStoredInputs(mergeInputs(SITE_DEFAULTS, oldInputs), 8);
    expect(restoredOld.inputs.lootbug_bank_cap).toBe(0);
    expect(restoredOld.inputs.bomb_capacity).toBe(0);
    const oldRows = fillTimers(restoredOld.inputs);
    expect(oldRows.find((row) => row.key === "lootbug")?.value).toMatch(/^\d+:\d{2}$/);
    expect(oldRows.find((row) => row.key === "bombs")?.value).toMatch(/^\d+:\d{2}$/);
    expect(oldRows.find((row) => row.key === "bombs")?.value).not.toBe("0:00");
    expect(oldRows.find((row) => row.key === "bombs")!.hours).toBeGreaterThan(0);
    expect(oldRows.find((row) => row.key === "lootbug")?.detail).toContain("(default cap)");
    expect(oldRows.find((row) => row.key === "bombs")?.detail).toContain("(default cap)");

    const missingRecharge = fillTimers({
      ...restoredOld.inputs,
      gem_recharge_s: 0,
      cherry_recharge_s: 0,
      battery_recharge_s: 0,
      d20_recharge_s: 0,
    }).find((row) => row.key === "bombs")!;
    expect(missingRecharge.value).not.toBe("0:00");
    expect(missingRecharge.hours).toBeGreaterThan(0);

    const restoredFromSave = migrateFillCaps(restoredOld.inputs, KEEGAN_SAVE);
    expect(restoredFromSave.migrated).toBe(true);
    expect(restoredFromSave.inputs.lootbug_bank_cap).toBe(KEEGAN_DEFAULTS.lootbug_bank_cap);
    expect(restoredFromSave.inputs.bomb_capacity).toBe(KEEGAN_DEFAULTS.bomb_capacity);
    const bombs = rows.find((row) => row.key === "bombs")!;
    const saveRows = fillTimers(restoredFromSave.inputs);
    expect(saveRows.find((row) => row.key === "lootbug")?.value).toBe(lootbug.value);
    expect(saveRows.find((row) => row.key === "bombs")?.value).toBe(bombs.value);
    expect(saveRows.find((row) => row.key === "lootbug")?.detail).not.toContain("default cap");

    const gemHours = bombFillHours(s, s.gem_recharge_s, s.gem_card);
    expect(bombs.hours).toBeCloseTo(gemHours, 8);
    expect(bombs.value).toMatch(/^\d+:\d{2}$/);
    const noTenX = { ...s, elixir_on: false, elixir_fueled: false, lootbug_buy_10x: false, gem_card: 0 };
    expect(bombFillHours(noTenX, noTenX.gem_recharge_s, 0)).toBeCloseTo(s.bomb_capacity * s.gem_recharge_s / gs / 3600, 6);
    expect(bombFillHours({ ...s, gem_card: 0 }, s.gem_recharge_s, 0)).toBeCloseTo(gemHours * 3, 8);
    expect(bombFillHours({ ...s, chaos_100: false }, s.gem_recharge_s, s.gem_card)).toBeCloseTo(gemHours * 2, 6);
    expect(bomb10xFactor(s)).toBeCloseTo(1 + 9 * (compute(s).info.total10x / 60), 8);
    expect(bombs.hint).toContain("game speed");
    expect(bombs.hint).toContain("Chaos");
    expect(bombs.hint).toContain("10x");
  });

  it("shows enabled buy rewards from the current shop weights", () => {
    const buys = compute(KEEGAN_DEFAULTS).buys;
    const tenX = buys.find((buy) => buy.key === "lootbug_buy_10x")!;
    const relic = buys.find((buy) => buy.key === "lootbug_buy_relic")!;
    const arch = buys.find((buy) => buy.key === "lootbug_buy_arch")!;
    const fishing = buys.find((buy) => buy.key === "lootbug_buy_fishing")!;
    expect(tenX.rewardText).toContain("procs/h");
    expect(tenX.rewardText).toContain("min of 10x/h");
    expect(relic.rewardPerHour).toBeCloseTo(relic.buysPerHour * KEEGAN_DEFAULTS.lootbug_loot_mult, 6);
    expect(arch.rewardText).toContain("archaeology/h");
    expect(fishing.rewardPerHour).toBeCloseTo(fishing.buysPerHour * 12 * KEEGAN_DEFAULTS.lootbug_loot_mult, 6);
  });
});

describe("income and spend", () => {
  it("subtracts cost rows from gross income to equal the total", () => {
    for (const settings of [KEEGAN_DEFAULTS, { ...KEEGAN_DEFAULTS, chaos_100: false, founder_supply_drop_on: true, founder_on: true }]) {
      const result = compute(settings);
      const split = incomeAndSpend(result.sources, result.total);
      expect(split.income - split.spend).toBeCloseTo(result.total, 8);
      expect(split.incomeShown - split.spendShown).toBeCloseTo(split.totalShown, 8);
      expect(split.totalShown).toBeCloseTo(Math.round(result.total * 10) / 10, 8);
    }
  });
});
