import { compute, type Inputs, type Result } from "./gems";
import { fmt } from "./format";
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

export type ChipId = BoostId | "base" | "other" | "lobster";

export type BoostDef = {
  id: BoostId;
  label: string;
  color: string;
  ink: string;
};

export const BOOSTS: BoostDef[] = [
  { id: "elixir", label: "Elixir", color: "#c4a0ff", ink: "#1b1028" },
  { id: "bear", label: "Bomb Bear", color: "#f0a35e", ink: "#2a1608" },
  { id: "lootbug10x", label: "Lootbug 10×", color: "#e879f9", ink: "#2a1030" },
  { id: "lootbugChests", label: "Lootbug chests", color: "#7dcea0", ink: "#0c2418" },
  { id: "chaos", label: "Chaos Totem", color: "#f0c36a", ink: "#2a2108" },
  { id: "cards", label: "Recharge cards", color: "#7aa7ff", ink: "#0c1830" },
  { id: "founder", label: "Founder supply drop", color: "#f0a0c0", ink: "#2a1018" },
  { id: "frogger", label: "Frogger", color: "#b6e36a", ink: "#162408" },
  { id: "starburst", label: "Starburst", color: "#a87888", ink: "#241418" },
  { id: "chain", label: "Chain Bomber", color: "#9ad0c8", ink: "#102422" },
  { id: "void", label: "Void", color: "#b9a6e8", ink: "#1a1428" },
  { id: "veinseeker", label: "Veinseeker", color: "#e0b48a", ink: "#2a1c10" },
  { id: "angler", label: "Angler", color: "#8ec5e8", ink: "#10202a" },
  { id: "midas", label: "Midas", color: "#e6d08a", ink: "#2a240c" },
  { id: "prism", label: "Prism", color: "#e8b0d8", ink: "#2a1424" },
];

export const BOOST_BY_ID: Record<BoostId, BoostDef> = Object.fromEntries(BOOSTS.map((b) => [b.id, b])) as Record<BoostId, BoostDef>;

export const BASE_CHIP = { id: "base" as const, label: "Base", color: "#7dd3c7" };
export const LOBSTER_CHIP = { id: "lobster" as const, label: "Buttery Lobster", color: "#96a85a" };
export const OTHER_CHIP = { id: "other" as const, label: "Base buys", color: "#9aabbc" };
export const CHIP_HINTS: Record<ChipId, string> = {
  base: "Includes: this row before the boosts listed beside it.\nNot included: those listed boosts.",
  other: "Includes: 10x, relic, archaeology, fishing and chest buys at your base lootbug rate.\nNot included: extra buys from Bomb Bear spawns (Bomb Bear chip), golden lootbugs (free).",
  elixir: "Includes: this chip's Elixir share of the row.\nNot included: the other chips on this row.",
  bear: "Includes: this chip's Bomb Bear share of the row.\nNot included: the other chips on this row.",
  lootbug10x: "Includes: extra bombs from the 10x lootbug buy.\nNot included: the 10x gem cost (Lootbug buys).",
  lootbugChests: "Includes: Charge Magnet gems from lootbug item chests.\nNot included: direct lootbug gems, buy costs.",
  chaos: "Includes: Chaos Totem on bomb recharge.\nNot included: other bomb boosts.",
  cards: "Includes: recharge cards on bombs.\nNot included: Elixir, Bomb Bear, 10x.",
  founder: "Includes: Charge Magnets from Founder supply-drop chests.\nNot included: Founder gem drops, lobster jackpot.",
  lobster: "Includes: the supply-drop jackpot that fills the freebie bank.\nNot included: crate gems and Charge Magnets.",
  frogger: "Includes: Frogger's share of this row.\nNot included: Frogger bombs and Lootfrogs.",
  starburst: "Includes: Starburst fuel spend, 140s + 7s per grade.\nNot included: other drone fuel.",
  chain: "Includes: Chain Bomber fuel spend, 220s + 11s per grade.\nNot included: other drone fuel.",
  void: "Includes: Void fuel spend.\nNot included: other drone fuel.",
  veinseeker: "Includes: Veinseeker fuel spend, 160s + 8s per grade.\nNot included: other drone fuel.",
  angler: "Includes: Angler fuel spend.\nNot included: other drone fuel.",
  midas: "Includes: Midas fuel spend.\nNot included: other drone fuel.",
  prism: "Includes: Prism fuel spend.\nNot included: other drone fuel.",
};

export type BoostChip = {
  id: ChipId;
  label: string;
  color: string;
  perHour: number;
  hint?: string;
};

export const BOMBS_BASE_HINT = "Includes: your recharge cards, Chaos Totem (always running; turn off under Bombs).\nNot included: Elixir, Bomb Bear, 10x (shown separately).";

const FUEL_ONLY: Array<{ id: BoostId; on: keyof Inputs }> = [
  { id: "starburst", on: "starburst_fueled" },
  { id: "chain", on: "chain_fueled" },
  { id: "void", on: "void_fueled" },
  { id: "veinseeker", on: "veinseeker_fueled" },
  { id: "angler", on: "angler_fueled" },
  { id: "midas", on: "midas_fueled" },
  { id: "prism", on: "prism_fueled" },
];

const FUEL_SOURCES: BoostId[] = ["elixir", "bear", "frogger", ...FUEL_ONLY.map((item) => item.id)];

// A source that is the row itself is not shown as a chip on that row.
const ROW_OWNER: Record<string, BoostId> = {
  founder: "founder",
  frogger_bombs: "frogger",
  lootfrog: "frogger",
};

const ROW_SOURCES: Record<string, BoostId[]> = {
  bombs: ["elixir", "bear", "lootbug10x"],
  magnet: ["bear", "lootbugChests", "founder"],
  lootbug: ["bear"],
  lootbug_buys: ["bear"],
  fuel: FUEL_SOURCES,
};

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

export function boostOff(s: Inputs, id: BoostId, rowKey?: string): Inputs {
  if (id === "elixir") return { ...s, elixir_on: false, elixir_fueled: false };
  if (id === "bear") return { ...s, bomb_bear_fueled: false, bear_on_fueled_cost: false };
  if (id === "lootbug10x") return { ...s, lootbug_buy_10x: false };
  if (id === "lootbugChests") return rowKey === "lootbug" ? { ...s, lootbug_buy_chests: false } : chestsOff(s);
  if (id === "chaos") return chaosOff(s);
  if (id === "cards") return { ...s, gem_card: 0, cherry_card: 0, battery_card: 0, d20_card: 0 };
  if (id === "founder") return { ...s, founder_on: false, founder_supply_drop_on: false };
  if (id === "frogger") return { ...s, frogger_on: false, frogger_fueled: false };
  const fuel = FUEL_ONLY.find((item) => item.id === id);
  if (fuel) return { ...s, [fuel.on]: false };
  return s;
}

function withCoalition(s: Inputs, sources: BoostId[], on: Set<BoostId>, rowKey: string): Inputs {
  let out = s;
  for (const id of sources) {
    if (!on.has(id)) out = boostOff(out, id, rowKey);
  }
  return out;
}

function factorial(n: number): number {
  let value = 1;
  for (let i = 2; i <= n; i++) value *= i;
  return value;
}

const ROW_EPS = 0.05;
const MULT_EPS = 0.02;

function shapleyShares(sources: BoostId[], value: (on: Set<BoostId>) => number): { base: number; shares: Record<string, number> } {
  const n = sources.length;
  const shares: Record<string, number> = {};
  for (const id of sources) shares[id] = 0;
  const memo = new Map<string, number>();
  const coalitionValue = (on: Set<BoostId>) => {
    const key = sources.filter((id) => on.has(id)).join(",");
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    const computed = value(on);
    memo.set(key, computed);
    return computed;
  };
  const total = 1 << n;
  for (let mask = 0; mask < total; mask++) {
    const on = new Set<BoostId>();
    for (let i = 0; i < n; i++) if (mask & (1 << i)) on.add(sources[i]);
    const size = on.size;
    const current = coalitionValue(on);
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) continue;
      const next = new Set(on);
      next.add(sources[i]);
      const weight = (factorial(size) * factorial(n - size - 1)) / factorial(n);
      shares[sources[i]] += weight * (coalitionValue(next) - current);
    }
  }
  return { base: coalitionValue(new Set()), shares };
}

function multiplicativeShares(
  row: number,
  base: number,
  sources: BoostId[],
  onlyOff: Record<string, number>,
): Record<string, number> | null {
  if (!(base > ROW_EPS) || !(row > ROW_EPS) || Math.abs(row - base) < ROW_EPS) return null;
  const logs: Record<string, number> = {};
  let product = 1;
  for (const id of sources) {
    const off = onlyOff[id];
    if (!(off > ROW_EPS)) return null;
    const factor = row / off;
    if (!(factor > 0) || !Number.isFinite(factor)) return null;
    logs[id] = Math.log(factor);
    product *= factor;
  }
  if (Math.abs(base * product - row) / row > MULT_EPS) return null;
  const denom = Math.log(row / base);
  if (!Number.isFinite(denom) || Math.abs(denom) < 1e-12) return null;
  const shares: Record<string, number> = {};
  // Split only the amount above Base so Base + source chips equal the row.
  for (const id of sources) shares[id] = (row - base) * (logs[id] / denom);
  return shares;
}

function lootbug10xHint(s: Inputs): string {
  const buy = compute(s).buys.find((offer) => offer.key === "lootbug_buy_10x");
  const cost = buy?.costPerHour ?? 0;
  const net = buy?.netPerHour ?? 0;
  const netText = `${net >= 0 ? "+" : "−"}${fmt(Math.abs(net), 1)}/h`;
  return `Includes: extra bombs from the 10x buy. Net gain about ${netText}.\nNot included: 10x buy cost −${fmt(cost, 1)}/h (in Lootbug buys).`;
}

function sourceChip(id: BoostId, perHour: number): BoostChip {
  const boost = BOOST_BY_ID[id];
  return { id, label: boost.label, color: boost.color, perHour };
}

export function boostChipsByRow(s: Inputs): Record<string, BoostChip[]> {
  const onRows = rowMap(compute(s));
  const chips: Record<string, BoostChip[]> = {};

  const founderRow = onRows.founder ?? 0;
  if (Math.abs(founderRow) >= ROW_EPS && s.founder_supply_drop_on && s.lobster_jackpot_on) {
    const crateGems = compute({ ...s, lobster_jackpot_on: false }).sources.find((source) => source.key === "founder")?.perHour ?? 0;
    const lobsterGems = founderRow - crateGems;
    if (Math.abs(lobsterGems) >= ROW_EPS && Math.abs(crateGems) >= ROW_EPS) {
      chips.founder = [
        { ...BASE_CHIP, perHour: crateGems, hint: "Includes: gems from the supply-drop crates.\nNot included: Buttery Lobster jackpot, Charge Magnets." },
        { ...LOBSTER_CHIP, perHour: lobsterGems, hint: CHIP_HINTS.lobster },
      ];
    }
  }

  for (const [rowKey, listed] of Object.entries(ROW_SOURCES)) {
    const row = onRows[rowKey];
    if (row === undefined || Math.abs(row) < ROW_EPS) continue;
    const owner = ROW_OWNER[rowKey];
    const sources = listed.filter((id) => {
      if (id === owner || !boostActive(s, id)) return false;
      if (rowKey === "lootbug" && id === "lootbugChests") return s.lootbug_buy_chests;
      return true;
    });
    if (sources.length === 0 || sources.length > 6) continue;

    const value = (on: Set<BoostId>) => rowMap(compute(withCoalition(s, sources, on, rowKey)))[rowKey] ?? 0;
    const base = value(new Set());
    const onlyOff: Record<string, number> = {};
    for (const id of sources) {
      const on = new Set(sources);
      on.delete(id);
      onlyOff[id] = value(on);
    }

    const costRow = row < 0;
    const mult = !costRow ? multiplicativeShares(row, base, sources, onlyOff) : null;
    const split = mult ? { base, shares: mult } : shapleyShares(sources, value);
    const shown = sources.filter((id) => Math.abs(split.shares[id]) >= ROW_EPS);
    const remainder = row - shown.reduce((sum, id) => sum + split.shares[id], 0);

    const rowChips: BoostChip[] = [];
    if (Math.abs(remainder) >= ROW_EPS) {
      rowChips.push(rowKey === "lootbug_buys"
        ? { ...OTHER_CHIP, perHour: remainder }
        : { ...BASE_CHIP, perHour: remainder, hint: rowKey === "bombs" ? BOMBS_BASE_HINT : rowKey === "lootbug" ? "Includes: direct lootbug gems at your base catch rate.\nNot included: Bomb Bear's extra spawns, buy costs, golden cherry charges (Gem Bombs)." : rowKey === "magnet" ? "Includes: Charge Magnet gems before Bear, lootbug chests, and Founder.\nNot included: Bomb Bear, lootbug chests, Founder supply drop (shown separately)." : undefined });
    }
    for (const id of shown) {
      const chip = sourceChip(id, split.shares[id]);
      if (rowKey === "bombs" && id === "lootbug10x") chip.hint = lootbug10xHint(s);
      if (rowKey === "bombs" && id === "elixir") chip.hint = "Includes: extra gem bombs from Elixir's 10x recharge.\nNot included: Elixir fuel cost (Drone fuel), Bomb Bear, 10x.";
      if (rowKey === "bombs" && id === "bear") chip.hint = "Includes: extra gem bombs from Bomb Bear.\nNot included: Bear's extra lootbugs, Bear fuel cost.";
      if (rowKey === "magnet" && id === "bear") chip.hint = "Includes: extra Charge Magnets from Bomb Bear's extra lootbugs.\nNot included: Bear bombs, Bear fuel, base magnets.";
      if (rowKey === "lootbug" && id === "bear") chip.hint = "Includes: extra direct gems from Bomb Bear's extra spawns.\nNot included: base lootbug gems, buy spend.";
      if (rowKey === "lootbug_buys" && id === "bear") chip.hint = "Includes: extra buy spend from Bomb Bear's extra spawns.\nNot included: base-rate buys (Base buys), golden lootbugs (free).";
      if (rowKey === "fuel" && id === "elixir") chip.hint = "Includes: Elixir fuel spend.\nNot included: Elixir's bomb boost (Gem Bombs).";
      if (rowKey === "fuel" && id === "bear") chip.hint = "Includes: Bomb Bear fuel spend.\nNot included: Bear bombs and extra lootbugs.";
      if (rowKey === "fuel" && id === "frogger") chip.hint = "Includes: Frogger fuel spend.\nNot included: Frogger bombs and Lootfrogs.";
      rowChips.push(chip);
    }
    // A single chip that only repeats the row adds no split.
    if (rowChips.length === 1 && Math.abs(rowChips[0].perHour - row) < ROW_EPS) continue;
    if (rowChips.length > 0) chips[rowKey] = rowChips;
  }
  return chips;
}

export function droneBoostId(droneKey: string): BoostId | null {
  if (droneKey === "elixir" || droneKey === "bear" || droneKey === "frogger") return droneKey;
  if (BOOSTS.some((boost) => boost.id === droneKey)) return droneKey as BoostId;
  return null;
}
