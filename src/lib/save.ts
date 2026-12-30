import { SITE_DEFAULTS, type Inputs } from "./gems";
import { applyExportCorrections, BANKED_BUFF_SECONDS, migrateStoredInputs } from "./storage";

// ===== Save JSON parsing =====
export type ImportReport = { inputs: Inputs; found: string[]; missing: string[]; notes: string[]; version?: string; error?: string };

export function parseSaveText(text: string): { data?: any; error?: string } {
  let t = text.trim().replace(/^\uFEFF/, "");
  if (!t) return { error: "Nothing pasted." };
  const attempts: string[] = [t];
  if (t.startsWith('"') && t.endsWith('"')) {
    attempts.push(t.slice(1, -1).replace(/""/g, '"'));
  }
  if (t.includes('""')) attempts.push(t.replace(/^"|"$/g, "").replace(/""/g, '"'));
  for (const a of attempts) {
    try {
      let v = JSON.parse(a);
      if (typeof v === "string") v = JSON.parse(v);
      if (v && typeof v === "object") return { data: v };
    } catch { /* try next */ }
  }
  return { error: "That doesn't look like valid JSON. Paste the full ExportStats text from the game." };
}

function formatBuffLeft(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

export function detectedExportBuffSummary(inputs: Inputs): string {
  const bits: string[] = [];
  if (inputs.export_10x_detected) bits.push(`10x Bomb Recharge (${formatBuffLeft(inputs.export_uptime_10x)} left)`);
  if (inputs.export_ice_cream_detected) bits.push(`Ice Cream (${formatBuffLeft(inputs.export_uptime_ice_cream)} left)`);
  if (inputs.export_chaos_temp_detected) bits.push(`short Chaos Totem (${formatBuffLeft(inputs.export_uptime_chaos)} left)`);
  if (inputs.export_blue_cow_detected) bits.push(`Blue Cow (${formatBuffLeft(inputs.export_uptime_blue_cow)} left)`);
  if (inputs.export_lantern_detected) bits.push(`Lootbug Lantern (${formatBuffLeft(inputs.export_uptime_lantern)} left)`);
  if (bits.length === 0) return "";
  return `Detected at export: ${bits.join(", ")}, removed.`;
}

export function encodeSettings(inputs: Inputs): string {
  const normalized: Inputs = {
    ...inputs,
    bear_on_fueled_cost: inputs.bomb_bear_fueled,
    founder_on: inputs.founder_supply_drop_on,
    founder_supply_drop_on: inputs.founder_supply_drop_on,
  };
  return JSON.stringify({ iomGemsSettings: 1, schemaVersion: 9, inputs: normalized });
}

export function restoreSettings(root: any, prev: Inputs): ImportReport {
  const fail = (error: string): ImportReport => ({ inputs: prev, found: [], missing: [], notes: [], error });
  if ((root.iomGemsSettings !== 1 && root.iomGemsSettings !== 2) || !root.inputs || typeof root.inputs !== "object" || Array.isArray(root.inputs)) {
    return fail("That settings code isn't a version this calculator can read.");
  }
  const out: Inputs = { ...prev };
  const values = root.inputs as Record<string, unknown>;
  for (const key of Object.keys(SITE_DEFAULTS) as (keyof Inputs)[]) {
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
    const v = values[key];
    const expected = typeof SITE_DEFAULTS[key];
    if (typeof v !== expected || (typeof v === "number" && !Number.isFinite(v)) ||
        (key === "bomb_cycle" && v !== "early" && v !== "late")) {
      return fail("That settings code has an invalid value for " + key + ". Nothing was changed.");
    }
    if (key === "lootbug_buy_cherry") continue;
    (out as unknown as Record<string, unknown>)[key] = v;
  }
  out.lootbug_buy_cherry = false;
  out.bear_on_fueled_cost = out.bomb_bear_fueled;
  if (out.frogger_fueled) out.frogger_on = true;
  const schemaVersion = typeof root.schemaVersion === "number" ? root.schemaVersion : 1;
  const migrated = migrateStoredInputs(out, schemaVersion, values);
  const notes = migrated.migrated
    ? ["That settings code came from an older calculator version, so bomb recharge or Bomb Bear spawn rate was recalculated."]
    : [];
  return { inputs: migrated.inputs, found: [], missing: [], notes };
}

export function isSettingsCode(text: string): boolean {
  const parsed = parseSaveText(text);
  return Boolean(parsed.data && !Array.isArray(parsed.data) && typeof parsed.data === "object" &&
    Object.prototype.hasOwnProperty.call(parsed.data, "iomGemsSettings"));
}

function uptimeAt(values: number[] | undefined, index: number): number {
  if (!values || values.length <= index || !Number.isFinite(values[index])) return 0;
  return values[index];
}

function applyDetectedExportBuffs(
  s: any,
  out: Inputs,
  found: string[],
  notes: string[],
  rsExported: number | undefined,
): void {
  const itemUptime = Array.isArray(s.item_uptime_array) ? s.item_uptime_array.map((x: any) => Number(x)) : undefined;
  const lbUptime = Array.isArray(s.lootbug_and_elixir_uptime_array) ? s.lootbug_and_elixir_uptime_array.map((x: any) => Number(x)) : undefined;
  const uptime10x = uptimeAt(lbUptime, 2);
  const uptimeIce = uptimeAt(itemUptime, 19);
  const uptimeChaos = uptimeAt(itemUptime, 9);
  const uptimeCow = uptimeAt(itemUptime, 13);
  const uptimeLantern = uptimeAt(itemUptime, 21);
  const uptimeMagnet = uptimeAt(itemUptime, 8);

  out.export_uptime_10x = uptime10x;
  out.export_uptime_ice_cream = uptimeIce;
  out.export_uptime_chaos = uptimeChaos;
  out.export_uptime_blue_cow = uptimeCow;
  out.export_uptime_lantern = uptimeLantern;
  out.export_uptime_charge_magnet = uptimeMagnet;

  // 10x is temporary only while some time remains and less than an hour is banked.
  const tenXTemp = uptime10x > 0 && uptime10x < BANKED_BUFF_SECONDS;
  // Ice Cream's 2.5x on exported bomb recharge is treated as an export artifact whenever the item is active.
  const iceCreamActive = uptimeIce > 0;
  const chaosBanked = uptimeChaos >= BANKED_BUFF_SECONDS;
  const chaosTemp = uptimeChaos > 0 && uptimeChaos < BANKED_BUFF_SECONDS;
  const cowTemp = uptimeCow > 0 && uptimeCow < BANKED_BUFF_SECONDS;
  const lanternTemp = uptimeLantern > 0 && uptimeLantern < BANKED_BUFF_SECONDS;

  out.export_10x_detected = tenXTemp;
  out.export_ice_cream_detected = iceCreamActive;
  out.export_chaos_banked_detected = chaosBanked;
  out.export_chaos_temp_detected = chaosTemp;
  out.export_blue_cow_detected = cowTemp;
  out.export_lantern_detected = lanternTemp;
  out.export_10x_buff = tenXTemp;
  out.export_ice_cream_buff = iceCreamActive;
  out.export_chaos_temp_buff = chaosTemp;
  out.export_blue_cow_buff = cowTemp;
  out.export_lantern_buff = lanternTemp;

  if (chaosBanked) out.chaos_100 = true;
  else if (chaosTemp) out.chaos_100 = false;
  else out.chaos_100 = true;
  // Banked Chaos is already inside the exported recharge speed. Temporary Chaos is
  // divided back out below, and an inactive Chaos was not in the export.
  out.chaos_in_recharge = chaosBanked;

  Object.assign(out, applyExportCorrections(out));

  if (rsExported !== undefined && rsExported > 0) {
    const rs = out.bomb_recharge_speed;
    const buffBits: string[] = [];
    if (tenXTemp) buffBits.push("10x Bomb Recharge");
    if (iceCreamActive) buffBits.push("Ice Cream");
    if (chaosTemp) buffBits.push("temporary Chaos Totem");
    found.push("Bomb recharge speed = " + (Math.round(rs * 10000) / 10000) + "x" + (buffBits.length ? " (export was " + (Math.round(rsExported * 10000) / 10000) + "x while " + buffBits.join(" and ") + " " + (buffBits.length > 1 ? "were" : "was") + " active; divided by 10 / 2.5 / 2 as needed)" : "") + " → Gem/Cherry/Battery/D20 recharge " + [315, 330, 345, 400].map((b) => (b / rs).toFixed(2)).join(" / ") + " s  [bomb_recharge_speed, base cooldowns from wiki]");
    notes.push("Bomb recharge seconds are derived as the wiki base cooldown (Gem 315, Cherry 330, Battery 345, D20 400 s) ÷ bomb_recharge_speed. Check them against your bomb tooltips if they differ.");
    if (tenXTemp) notes.push("Your export was taken while the 10x Bomb Recharge buff was active, so its bomb recharge speed was divided by 10. The average 10x uptime from Lootbugs and the Elixir drone is counted separately.");
    if (iceCreamActive) notes.push("Your export was taken while Ice Cream was active, so its bomb recharge speed was divided by 2.5.");
    if (chaosTemp) notes.push("Your export was taken while Chaos Totem was temporary, so its bomb recharge speed was divided by 2 and Chaos 100% uptime was left off.");
    if (chaosBanked) notes.push("Chaos Totem is banked in this export, so Chaos 100% uptime was turned on.");
  }
  if (cowTemp) notes.push("Blue Cow was temporary in this export, so game speed was divided by 2.");
  if (uptimeCow >= BANKED_BUFF_SECONDS) notes.push("Blue Cow is banked in this export, so game speed was kept.");
  if (lanternTemp) notes.push("Lootbug Lantern was temporary in this export, so lootbug spawn rate was divided by 3.");
  if (uptimeLantern >= BANKED_BUFF_SECONDS) notes.push("Lootbug Lantern is banked in this export, so lootbug spawn rate was kept.");
  if (out.export_bear_fueled) notes.push("The exported lootbug spawn rate included a fueled Bomb Bear, so the stored spawn rate is the base without Bear. Turning Bomb Bear on multiplies that base again.");
  if (tenXTemp) found.push("10x Bomb Recharge divided by 10  [lootbug_and_elixir_uptime_array[2]]");
}

export function importSave(text: string, prev: Inputs): ImportReport {
  const parsed = parseSaveText(text);
  if (!parsed.data) return { inputs: prev, found: [], missing: [], notes: [], error: parsed.error };
  const root = parsed.data;
  if (!Array.isArray(root) && Object.prototype.hasOwnProperty.call(root, "iomGemsSettings")) return restoreSettings(root, prev);
  const s: any = root.stats && typeof root.stats === "object" ? root.stats : root;
  const out: Inputs = { ...prev };
  const found: string[] = [];
  const missing: string[] = [];
  const notes: string[] = [];
  const num = (k: string): number | undefined => {
    const v = s[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
    return undefined;
  };
  const bool = (k: string): boolean | undefined => (typeof s[k] === "boolean" ? s[k] : undefined);
  const arr = (k: string): number[] | undefined => (Array.isArray(s[k]) ? s[k].map((x: any) => Number(x)) : undefined);
  const take = (key: string, label: string, apply: (v: number) => void, required = true) => {
    const v = num(key);
    if (v === undefined) { if (required) missing.push(label + " (" + key + ")"); return false; }
    apply(v); found.push(label + " = " + (Math.round(v * 10000) / 10000) + "  [" + key + "]");
    return true;
  };

  if (num("freebie_cooldown_seconds") === undefined && num("game_speed_multi") === undefined && num("obelisk_level") === undefined) {
    return { inputs: prev, found: [], missing: [], notes: [], error: "This JSON doesn't contain Idle Obelisk Miner ExportStats fields (no stats.freebie_cooldown_seconds / game_speed_multi)." };
  }

  take("game_speed_multi", "Game speed", (v) => { out.game_speed = v; out.game_speed_export = v; });
  take("obelisk_level", "Obelisk level", (v) => { out.obelisk_level = Math.trunc(v); });
  take("freebie_gems_bonus", "Freebie gems", (v) => { out.freebie_gems = v; });
  take("freebie_cooldown_seconds", "Freebie cooldown (s)", (v) => { out.freebie_timer_sec = v; });
  take("freebie_5x_chance", "Freebie jackpot %", (v) => { out.jackpot_pct = v; });
  take("freebie_refresh_chance", "Instant refresh %", (v) => { out.refresh_pct = v; });
  take("freebie_bank_cap", "Banked freebie cap", (v) => { out.banked_freebies_cap = v; });
  take("stonks_chance", "Stonks chance %", (v) => { out.stonks_pct = v; out.stonks_on = v > 0; });
  take("stonks_multi", "Stonks multiplier", (v) => { out.stonks_mult = v; });
  take("super_stonks_chance", "Super Stonks chance %", (v) => { out.super_stonks_pct = v; });
  take("super_stonks_multi", "Super Stonks multiplier", (v) => { out.super_stonks_mult = v; });
  take("ultra_stonks_chance", "Ultra Stonks chance %", (v) => { out.ultra_stonks_pct = v; });
  take("ultra_stonks_multi", "Ultra Stonks multiplier", (v) => { out.ultra_stonks_mult = v; });
  take("worlds_unlocked", "Worlds unlocked", (v) => { out.worlds_unlocked = Math.max(1, Math.min(4, Math.trunc(v))); });
  const sop = num("statue_8_set2");
  if (sop === undefined) missing.push("Statue of Soprano (statue_8_set2)");
  else { out.soprano_level = Math.max(0, Math.min(3, Math.trunc(sop))); found.push("Statue of Soprano level = " + out.soprano_level + "  [statue_8_set2]"); }

  take("bomb_free_chance", "Free bomb chance %", (v) => { out.free_bomb_pct = v; });
  take("bomb_cherry3x_chance", "Cherry 3x charge chance %", (v) => { out.cherry3x_pct = v; });
  const rsExported = num("bomb_recharge_speed");
  if (rsExported === undefined || rsExported <= 0) missing.push("Bomb recharge speed (bomb_recharge_speed)");
  else out.bomb_recharge_export_speed = rsExported;
  const ws = arr("workshop_array");
  if (!ws) missing.push("D20 charges / bomb unlocks (workshop_array)");
  else {
    const hasIndex = (i: number) => Array.isArray(s.workshop_array) && s.workshop_array[i] !== null &&
      s.workshop_array[i] !== undefined && Number.isFinite(ws[i]);
    if (hasIndex(11)) out.d20_charges = 20 + ws[11];
    if (hasIndex(18)) out.veinmorph_bomb = ws[18] > 0;
    if (hasIndex(10)) out.megabomb = ws[10] > 0;
    found.push("D20 charges distributed = " + out.d20_charges + "  [20 + workshop_array[11]]");
    found.push("Veinmorph bomb " + (out.veinmorph_bomb ? "unlocked" : "not unlocked") + ", Megabomb " + (out.megabomb ? "unlocked" : "not unlocked") + "  [workshop_array]");
  }
  const trib = arr("fishing_legendary_tribute_levels_array");
  if (trib) { out.golden_gem_bomb = (trib[6] ?? 0) >= 3; found.push("Golden Gem Bomb " + (out.golden_gem_bomb ? "yes" : "no") + "  [fishing_legendary_tribute_levels_array[6]]"); }
  take("chest_items_bonus", "Items per item chest", (v) => { out.items_per_chest = v; });

  // Lootbugs
  take("lootbug_spawn_rate", "Lootbug spawn rate", (v) => { out.lootbug_spawn_rate = v; out.lootbug_spawn_export = v; });
  take("lootbug_bank_cap", "Banked lootbug cap", (v) => { out.lootbug_bank_cap = v; }, false);
  take("bomb_capacity", "Bomb capacity", (v) => { out.bomb_capacity = v; }, false);
  take("lootbug_triple_chance", "Triple lootbug %", (v) => { out.lootbug_triple_pct = v; });
  take("lootbug_golden_chance", "Golden lootbug %", (v) => { out.lootbug_golden_pct = v; });
  take("lootbug_loot_multi", "Lootbug loot multiplier", (v) => { out.lootbug_loot_mult = v; });
  take("lootbug_gem_cost_reduction", "Lootbug gem cost reduction", (v) => { out.lootbug_cost_reduction = v; });

  // Drones
  const suits = arr("drones_suit_level_array");
  const be = bool("is_drone_bear_equipped_and_fueled");
  if (be !== undefined) {
    out.bomb_bear_fueled = be;
    out.bear_on_fueled_cost = be;
    out.export_bear_fueled = be;
    found.push("Bomb Bear equipped & fueled = " + be);
  }
  take("bear_fuel_grade", "Bomb Bear fuel grade", (v) => { out.bear_grade = v; out.bear_grade_export = v; }, false);
  const ee = bool("is_drone_elixir_equipped");
  const ef = bool("is_drone_elixir_equipped_and_fueled");
  if (ee !== undefined) { out.elixir_on = ee; found.push("Elixir drone equipped = " + ee); }
  if (ef !== undefined) { out.elixir_fueled = ef; found.push("Elixir drone fueled = " + ef); }
  take("elixir_fuel_grade", "Elixir fuel grade", (v) => { out.elixir_grade = v; }, false);
  if (suits && suits.length > 4) { out.elixir_suit = suits[4]; found.push("Elixir suit level = " + suits[4] + "  [drones_suit_level_array[4]]"); }
  take("elixir_crit_chance", "Elixir crit chance", (v) => { out.elixir_crit_chance = v; }, false);
  take("elixir_crit_multi", "Elixir crit multiplier", (v) => { out.elixir_crit_mult = v; }, false);
  const droneMap: Array<[string, keyof Inputs, keyof Inputs]> = [
    ["starburst", "starburst_fueled", "starburst_grade"], ["frogger", "frogger_fueled", "frogger_grade"],
    ["chain", "chain_fueled", "chain_grade"], ["void", "void_fueled", "void_grade"],
    ["veinseeker", "veinseeker_fueled", "veinseeker_grade"], ["angler", "angler_fueled", "angler_grade"],
    ["midas", "midas_fueled", "midas_grade"], ["prism", "prism_fueled", "prism_grade"],
  ];
  for (const [name, onK, gK] of droneMap) {
    const f = bool("is_drone_" + name + "_equipped_and_fueled");
    if (f !== undefined) (out as any)[onK] = f;
    const g = num(name + "_fuel_grade");
    if (g !== undefined) (out as any)[gK] = g;
  }
  // Frogger and Lootfrogs. Frogger suit is index 3 in the wiki's ExportStats drone mapping.
  const frogEquipped = bool("is_drone_frogger_equipped");
  const frogFueled = bool("is_drone_frogger_equipped_and_fueled");
  if (frogEquipped !== undefined) {
    out.frogger_on = frogEquipped || frogFueled === true;
    if (!frogEquipped && frogFueled === undefined) out.frogger_fueled = false;
    found.push("Frogger drone equipped = " + frogEquipped + "  [is_drone_frogger_equipped]");
  }
  if (frogFueled !== undefined) {
    out.frogger_fueled = frogFueled;
    if (frogFueled) out.frogger_on = true;
    found.push("Frogger drone equipped & fueled = " + frogFueled + "  [is_drone_frogger_equipped_and_fueled]");
  }
  if (suits && suits.length > 3 && Array.isArray(s.drones_suit_level_array) &&
      s.drones_suit_level_array[3] !== null && Number.isFinite(suits[3])) {
    out.frogger_suit = Math.max(0, Math.min(20, suits[3]));
    found.push("Frogger suit level = " + out.frogger_suit + "  [drones_suit_level_array[3]]");
  }
  take("lootfrog_loot_multi", "Lootfrog loot multiplier (×)", (v) => { out.lootfrog_loot_mult = v; }, false);
  take("lootfrog_triple_spawn_chance", "Triple lootfrog chance (%)", (v) => { out.lootfrog_triple_pct = v; }, false);
  take("lootfrog_10x_spawn_chance", "10× lootfrog chance (%)", (v) => { out.lootfrog_10x_pct = v; }, false);
  take("lootfrog_capacity", "Lootfrog capacity", (v) => { out.lootfrog_capacity = v; }, false);
  take("lootfrog_golden_chance", "Golden lootfrog chance (%)", (v) => { out.lootfrog_golden_pct = v; }, false);
  take("lootfrog_golden_multi", "Golden lootfrog multiplier (×)", (v) => { out.lootfrog_golden_mult = v; }, false);
  take("lootfrog_big_chance", "Big lootfrog chance (%)", (v) => { out.lootfrog_big_pct = v; }, false);
  take("lootfrog_big_multi", "Big lootfrog multiplier (×)", (v) => { out.lootfrog_big_mult = v; }, false);
  take("lootfrog_massive_chance", "Massive lootfrog chance (%)", (v) => { out.lootfrog_massive_pct = v; }, false);
  take("lootfrog_massive_multi", "Massive lootfrog multiplier (×)", (v) => { out.lootfrog_massive_mult = v; }, false);
  const blackHole = num("black_hole_level");
  if (blackHole !== undefined) {
    out.black_hole_level = blackHole;
    out.lootfrogs_unlocked = blackHole > 0;
    if (blackHole <= 0) notes.push("Your export shows Black Hole level 0, so Lootfrogs aren't unlocked yet and are left out of the totals. They'll show up automatically once an import shows Black Hole 1 or higher (or turn on Count lootfrogs in the Frogger section for a what-if).");
  }
  take("coal_fuel_duration_multi", "Fuel duration multiplier", (v) => { out.fuel_duration_mult = v; });
  take("coal_fuel_save_chance", "Fuel save chance %", (v) => { out.fuel_save_pct = v; });
  const rod = num("fishing_rod_power");
  if (rod !== undefined) out.fishing_unlocked = rod > 0;

  applyDetectedExportBuffs(s, out, found, notes, rsExported);

  missing.push("Skill shard chance from freebies (not in export; site default 12%)");
  missing.push("Founder status and VIP Lounge level (not in export)");
  missing.push("Bomb recharge cards for Gem/Cherry/Battery/D20 (not in export)");
  missing.push("Gem Bomb gem chance (not in export; base 3%)");
  missing.push("D20 refill chance (not in export; base 5%)");
  missing.push("Bomb cycle early/late (play choice)");
  missing.push("Which Lootbug gem buffs you buy (site default: 10x Bomb Recharge only)");
  missing.push("Chaos Totem obtain chance and duration (site defaults 4.6%, 2:30)");
  missing.push("W3 floor debuff (depends on the floor you sit on)");

  return { inputs: out, found, missing, notes, version: typeof root.version === "string" ? root.version : undefined };
}
