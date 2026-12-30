import { bombBearSpawnMult, SITE_DEFAULTS, type Inputs } from "./gems";

export const STORE_KEY = "iom-gems-calculator:v1";
export const STORE_SCHEMA = 9;

export type StoredReport = { found: string[]; missing: string[]; notes: string[]; version?: string };
export type Stored = { inputs: Inputs; savedAt?: string; version?: string; report?: StoredReport | null; migrated?: boolean; schemaVersion?: number; rawSave?: string };

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function mergeInputs(base: Inputs, patch: unknown): Inputs {
  const out: Inputs = { ...base };
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return out;
  const values = patch as Record<string, unknown>;
  for (const key of Object.keys(SITE_DEFAULTS) as (keyof Inputs)[]) {
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
    const v = values[key];
    const expected = typeof SITE_DEFAULTS[key];
    if (typeof v !== expected) continue;
    if (typeof v === "number" && !isFiniteNumber(v)) continue;
    if (key === "bomb_cycle" && v !== "early" && v !== "late") continue;
    if (key === "lootbug_buy_cherry") continue;
    (out as unknown as Record<string, unknown>)[key] = v;
  }
  out.lootbug_buy_cherry = false;
  out.bear_on_fueled_cost = out.bomb_bear_fueled;
  if (out.frogger_fueled) out.frogger_on = true;
  return out;
}

export function recomputeBombRecharge(inputs: Inputs, speed: number): Inputs {
  if (!(speed > 0)) return inputs;
  return {
    ...inputs,
    bomb_recharge_speed: speed,
    gem_recharge_s: 315 / speed,
    cherry_recharge_s: 330 / speed,
    battery_recharge_s: 345 / speed,
    d20_recharge_s: 400 / speed,
  };
}

export const BANKED_BUFF_SECONDS = 3600;

export function effectiveBombRechargeSpeed(exported: number, tenX: boolean, iceCream: boolean, chaosTemp = false): number {
  let speed = exported;
  if (tenX) speed /= 10;
  if (iceCream) speed /= 2.5;
  if (chaosTemp) speed /= 2;
  return speed;
}

export function chaosInRechargeAfterExportToggle(inputs: Inputs): boolean {
  if (!(inputs.bomb_recharge_export_speed > 0)) return inputs.chaos_in_recharge;
  if (inputs.export_chaos_temp_buff) return false;
  return inputs.export_chaos_banked_detected || inputs.chaos_in_recharge;
}

export function applyExportRechargeBuffs(inputs: Inputs): Inputs {
  return applyExportCorrections(inputs);
}

export function applyExportCorrections(inputs: Inputs): Inputs {
  let out = inputs;
  const exported = out.bomb_recharge_export_speed;
  if (exported > 0) {
    out = recomputeBombRecharge(
      out,
      effectiveBombRechargeSpeed(exported, out.export_10x_buff, out.export_ice_cream_buff, out.export_chaos_temp_buff),
    );
  }
  if (out.game_speed_export > 0) {
    out = { ...out, game_speed: out.export_blue_cow_buff ? out.game_speed_export / 2 : out.game_speed_export };
  }
  if (out.lootbug_spawn_export > 0) {
    let spawn = out.export_lantern_buff ? out.lootbug_spawn_export / 3 : out.lootbug_spawn_export;
    if (out.export_bear_fueled) spawn /= bombBearSpawnMult(out.bear_grade_export);
    out = { ...out, lootbug_spawn_rate: spawn };
  }
  return out;
}

// Schema 2 stored the exported lootbug spawn rate, which already included a fueled Bomb Bear.
export function migrateBearSpawnBase(inputs: Inputs, schemaVersion: number): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 3) return { inputs, migrated: false };
  if (!inputs.bomb_bear_fueled || !(inputs.lootbug_spawn_rate > 0)) {
    return {
      inputs: { ...inputs, export_bear_fueled: false, bear_grade_export: inputs.bear_grade },
      migrated: false,
    };
  }
  const mult = bombBearSpawnMult(inputs.bear_grade);
  return {
    inputs: {
      ...inputs,
      lootbug_spawn_rate: inputs.lootbug_spawn_rate / mult,
      export_bear_fueled: true,
      bear_grade_export: inputs.bear_grade,
    },
    migrated: true,
  };
}

// Older imports stored bomb_recharge_speed while the 10x buff was active.
// Those saves have a very high speed and gem recharge under 4 seconds.
export function migrateRowToggles(inputs: Inputs, schemaVersion: number, raw?: unknown): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 4) return { inputs, migrated: false };
  const values = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const founderSupply = typeof values.founder_supply_drop_on === "boolean" ? values.founder_supply_drop_on : true;
  const lobster = typeof values.lobster_jackpot_on === "boolean" ? values.lobster_jackpot_on : true;
  const magnets = typeof values.charge_magnets_on === "boolean" ? values.charge_magnets_on : true;
  const migrated = inputs.founder_supply_drop_on !== founderSupply || inputs.lobster_jackpot_on !== lobster || inputs.charge_magnets_on !== magnets;
  return {
    inputs: { ...inputs, founder_supply_drop_on: founderSupply, lobster_jackpot_on: lobster, charge_magnets_on: magnets },
    migrated,
  };
}

export function migrateCherryBuy(inputs: Inputs, _schemaVersion: number, _raw?: unknown): { inputs: Inputs; migrated: boolean } {
  return { inputs: { ...inputs, lootbug_buy_cherry: false }, migrated: inputs.lootbug_buy_cherry !== false };
}

export function migrateChaosDefault(inputs: Inputs, schemaVersion: number, raw?: unknown): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 6) return { inputs, migrated: false };
  const values = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  if (typeof values.chaos_100 === "boolean") return { inputs, migrated: false };
  return { inputs: { ...inputs, chaos_100: true }, migrated: inputs.chaos_100 !== true };
}

export function migrateChaosInRecharge(inputs: Inputs, schemaVersion: number): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 7) return { inputs, migrated: false };
  const chaos_in_recharge = inputs.export_chaos_banked_detected
    || (!inputs.export_chaos_temp_buff && !(inputs.bomb_recharge_export_speed > 0));
  return { inputs: { ...inputs, chaos_in_recharge }, migrated: inputs.chaos_in_recharge !== chaos_in_recharge };
}

export function migrateFounderSupply(inputs: Inputs, schemaVersion: number, raw?: unknown): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 6) return { inputs, migrated: false };
  const values = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const founderOn = typeof values.founder_on === "boolean" ? values.founder_on : inputs.founder_on;
  const supply = typeof values.founder_supply_drop_on === "boolean" ? values.founder_supply_drop_on : inputs.founder_supply_drop_on;
  const combined = founderOn && supply;
  return {
    inputs: { ...inputs, founder_on: combined, founder_supply_drop_on: combined },
    migrated: inputs.founder_on !== combined || inputs.founder_supply_drop_on !== combined,
  };
}

export function capsFromRawSave(rawSave: unknown): { lootbug_bank_cap?: number; bomb_capacity?: number } {
  if (typeof rawSave !== "string" || rawSave.trim() === "") return {};
  try {
    let parsed: unknown = JSON.parse(rawSave);
    if (typeof parsed === "string") parsed = JSON.parse(parsed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const root = parsed as Record<string, unknown>;
    const stats = root.stats && typeof root.stats === "object" && !Array.isArray(root.stats)
      ? root.stats as Record<string, unknown>
      : root;
    const loot = Number(stats.lootbug_bank_cap);
    const bomb = Number(stats.bomb_capacity);
    return {
      lootbug_bank_cap: Number.isFinite(loot) && loot > 0 ? loot : undefined,
      bomb_capacity: Number.isFinite(bomb) && bomb > 0 ? bomb : undefined,
    };
  } catch {
    return {};
  }
}

export function migrateFillCaps(inputs: Inputs, rawSave?: unknown): { inputs: Inputs; migrated: boolean } {
  const fromSave = capsFromRawSave(rawSave);
  let next = inputs;
  let migrated = false;
  if (!(next.lootbug_bank_cap > 0) && fromSave.lootbug_bank_cap) {
    next = { ...next, lootbug_bank_cap: fromSave.lootbug_bank_cap };
    migrated = true;
  }
  if (!(next.bomb_capacity > 0) && fromSave.bomb_capacity) {
    next = { ...next, bomb_capacity: fromSave.bomb_capacity };
    migrated = true;
  }
  return { inputs: next, migrated };
}

export function migrateStoredInputs(inputs: Inputs, schemaVersion: number, raw?: unknown, rawSave?: unknown): { inputs: Inputs; migrated: boolean } {
  const recharge = migrateBombRecharge(inputs, schemaVersion);
  const bear = migrateBearSpawnBase(recharge.inputs, schemaVersion);
  const rows = migrateRowToggles(bear.inputs, schemaVersion, raw);
  const cherry = migrateCherryBuy(rows.inputs, schemaVersion, raw);
  const founder = migrateFounderSupply(cherry.inputs, schemaVersion, raw);
  const chaos = migrateChaosDefault(founder.inputs, schemaVersion, raw);
  const chaosRecharge = migrateChaosInRecharge(chaos.inputs, schemaVersion);
  const caps = migrateFillCaps(chaosRecharge.inputs, rawSave);
  return { inputs: caps.inputs, migrated: recharge.migrated || bear.migrated || rows.migrated || cherry.migrated || founder.migrated || chaos.migrated || chaosRecharge.migrated || caps.migrated };
}

export function migrateBombRecharge(inputs: Inputs, schemaVersion: number): { inputs: Inputs; migrated: boolean } {
  if (schemaVersion >= 2) return { inputs, migrated: false };
  const speed = inputs.bomb_recharge_speed;
  const gem = inputs.gem_recharge_s;
  if (speed >= 80 && gem > 0 && gem < 4) {
    return { inputs: recomputeBombRecharge(inputs, speed / 10), migrated: true };
  }
  if (speed > 0) {
    const expected = 315 / speed;
    if (Math.abs(expected - gem) / expected > 0.02) {
      return { inputs: recomputeBombRecharge(inputs, speed), migrated: true };
    }
  }
  return { inputs, migrated: false };
}

export function loadStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (v && v.inputs && typeof v.inputs === "object") {
      const report = v.report && typeof v.report === "object"
        ? {
            found: Array.isArray(v.report.found) ? v.report.found.filter((x: unknown) => typeof x === "string") : [],
            missing: Array.isArray(v.report.missing) ? v.report.missing.filter((x: unknown) => typeof x === "string") : [],
            notes: Array.isArray(v.report.notes) ? v.report.notes.filter((x: unknown) => typeof x === "string") : [],
            version: typeof v.report.version === "string" ? v.report.version : undefined,
          }
        : null;
      const schemaVersion = typeof v.schemaVersion === "number" ? v.schemaVersion : 1;
      const rawSave = typeof v.rawSave === "string" ? v.rawSave : undefined;
      const merged = mergeInputs(SITE_DEFAULTS, v.inputs);
      const migrated = migrateStoredInputs(merged, schemaVersion, v.inputs, rawSave);
      return { inputs: migrated.inputs, savedAt: v.savedAt, version: v.version, report, migrated: migrated.migrated, schemaVersion: STORE_SCHEMA, rawSave };
    }
  } catch { /* storage unavailable */ }
  return null;
}

export function saveStored(inputs: Inputs, version?: string, report?: StoredReport | null, rawSave?: string): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify({
      schemaVersion: STORE_SCHEMA,
      inputs,
      version,
      report: report ?? null,
      rawSave: rawSave || undefined,
      savedAt: new Date().toISOString(),
    }));
    return true;
  } catch { return false; }
}
