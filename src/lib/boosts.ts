import { compute, type Inputs, type Result } from "./gems";
import { applyExportCorrections } from "./storage";

export type BoostId =
  | "elixir"
  | "bear"
  | "lootbug10x"
  | "lootbugChests"
  | "chaos"
  | "cards"
  | "founder"
  | "frogger"
  | "starburst"
  | "chain"
  | "void"
  | "veinseeker"
  | "angler"
  | "midas"
  | "prism";

export type BoostDef = {
  id: BoostId;
  label: string;
  color: string;
  ink: string;
};

export const BOOSTS: BoostDef[] = [
  { id: "elixir", label: "Elixir", color: "#c4a0ff", ink: "#1b1028" },
  { id: "bear", label: "Bomb Bear", color: "#f0a35e", ink: "#2a1608" },
  { id: "lootbug10x", label: "Lootbug 10×", color: "#5ec8e8", ink: "#06202a" },
  { id: "lootbugChests", label: "Lootbug chests", color: "#7dcea0", ink: "#0c2418" },
  { id: "chaos", label: "Chaos Totem", color: "#f0c36a", ink: "#2a2108" },
  { id: "cards", label: "Recharge cards", color: "#7aa7ff", ink: "#0c1830" },
  { id: "founder", label: "Founder supply drop", color: "#f0a0c0", ink: "#2a1018" },
  { id: "frogger", label: "Frogger", color: "#b6e36a", ink: "#162408" },
  { id: "starburst", label: "Starburst", color: "#ff8f70", ink: "#2a120c" },
  { id: "chain", label: "Chain Bomber", color: "#9ad0c8", ink: "#102422" },
  { id: "void", label: "Void", color: "#b9a6e8", ink: "#1a1428" },
  { id: "veinseeker", label: "Veinseeker", color: "#e0b48a", ink: "#2a1c10" },
  { id: "angler", label: "Angler", color: "#8ec5e8", ink: "#10202a" },
  { id: "midas", label: "Midas", color: "#e6d08a", ink: "#2a240c" },
  { id: "prism", label: "Prism", color: "#e8b0d8", ink: "#2a1424" },
];

export const BOOST_BY_ID: Record<BoostId, BoostDef> = Object.fromEntries(BOOSTS.map((b) => [b.id, b])) as Record<BoostId, BoostDef>;

export type BoostChip = {
  id: BoostId;
  label: string;
  color: string;
  perHour: number;
};

const FUEL_ONLY: Array<{ id: BoostId; on: keyof Inputs }> = [
  { id: "starburst", on: "starburst_fueled" },
  { id: "chain", on: "chain_fueled" },
  { id: "void", on: "void_fueled" },
  { id: "veinseeker", on: "veinseeker_fueled" },
  { id: "angler", on: "angler_fueled" },
  { id: "midas", on: "midas_fueled" },
  { id: "prism", on: "prism_fueled" },
];

function rowMap(result: Result): Record<string, number> {
  const rows: Record<string, number> = {};
  for (const source of result.sources) rows[source.key] = source.perHour;
  return rows;
}

function chaosOff(s: Inputs): Inputs {
  if (s.chaos_100) {
    return {
      ...s,
      gem_recharge_s: s.gem_recharge_s * 2,
      cherry_recharge_s: s.cherry_recharge_s * 2,
      battery_recharge_s: s.battery_recharge_s * 2,
      d20_recharge_s: s.d20_recharge_s * 2,
    };
  }
  const cleared = { ...s, chaos_obtain_pct: 0, export_chaos_temp_buff: false };
  return s.bomb_recharge_export_speed > 0 ? applyExportCorrections(cleared) : cleared;
}

function chestsOff(s: Inputs): Inputs {
  // Free lootbug chests and the chest buy both land in Charge Magnets.
  // Turning lootbugs off removes those chests; the buy flag is cleared too.
  return { ...s, lootbug_on: false, lootbug_buy_chests: false };
}

export function boostActive(s: Inputs, id: BoostId): boolean {
  if (id === "elixir") return s.elixir_on;
  if (id === "bear") return s.bomb_bear_fueled;
  if (id === "lootbug10x") return s.lootbug_on && s.lootbug_buy_10x;
  if (id === "lootbugChests") return s.lootbug_on;
  if (id === "chaos") return s.chaos_100 || s.chaos_obtain_pct > 0 || s.export_chaos_temp_buff;
  if (id === "cards") return s.gem_card > 0 || s.cherry_card > 0 || s.battery_card > 0 || s.d20_card > 0;
  if (id === "founder") return s.founder_supply_drop_on;
  if (id === "frogger") return s.frogger_on || s.frogger_fueled;
  const fuel = FUEL_ONLY.find((item) => item.id === id);
  return fuel ? Boolean(s[fuel.on]) : false;
}

export function boostOff(s: Inputs, id: BoostId): Inputs {
  if (id === "elixir") return { ...s, elixir_on: false, elixir_fueled: false };
  if (id === "bear") return { ...s, bomb_bear_fueled: false, bear_on_fueled_cost: false };
  if (id === "lootbug10x") return { ...s, lootbug_buy_10x: false };
  if (id === "lootbugChests") return chestsOff(s);
  if (id === "chaos") return chaosOff(s);
  if (id === "cards") return { ...s, gem_card: 0, cherry_card: 0, battery_card: 0, d20_card: 0 };
  if (id === "founder") return { ...s, founder_on: false, founder_supply_drop_on: false };
  if (id === "frogger") return { ...s, frogger_on: false, frogger_fueled: false };
  const fuel = FUEL_ONLY.find((item) => item.id === id);
  if (fuel) return { ...s, [fuel.on]: false };
  return s;
}

const ROW_EPS = 0.05;

export function boostChipsByRow(s: Inputs): Record<string, BoostChip[]> {
  const on = compute(s);
  const onRows = rowMap(on);
  const chips: Record<string, BoostChip[]> = {};
  for (const boost of BOOSTS) {
    if (!boostActive(s, boost.id)) continue;
    const offRows = rowMap(compute(boostOff(s, boost.id)));
    for (const key of Object.keys(onRows)) {
      // Lootbug chests only claim the Charge Magnets change. Turning lootbugs
      // off also moves Gem Bombs and Lootbugs, which belong to other sources.
      if (boost.id === "lootbugChests" && key !== "magnet") continue;
      const delta = (onRows[key] ?? 0) - (offRows[key] ?? 0);
      if (Math.abs(delta) < ROW_EPS) continue;
      if (!chips[key]) chips[key] = [];
      chips[key].push({ id: boost.id, label: boost.label, color: boost.color, perHour: delta });
    }
  }
  return chips;
}

export function droneBoostId(droneKey: string): BoostId | null {
  if (droneKey === "elixir" || droneKey === "bear" || droneKey === "frogger") return droneKey;
  if (BOOSTS.some((boost) => boost.id === droneKey)) return droneKey as BoostId;
  return null;
}
