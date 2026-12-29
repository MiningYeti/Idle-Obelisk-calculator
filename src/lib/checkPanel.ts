import { compute, effectiveLootbugSpawnRate, type Inputs } from "./gems";

export type CheckRow = { label: string; value: string };

function n(value: number, digits: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function removedBuffs(s: Inputs): string {
  const bits: string[] = [];
  if (s.export_10x_buff) bits.push("10x Bomb Recharge");
  if (s.export_ice_cream_buff) bits.push("Ice Cream");
  if (s.export_chaos_temp_buff) bits.push("short Chaos Totem");
  if (s.export_blue_cow_buff) bits.push("Blue Cow");
  if (s.export_lantern_buff) bits.push("Lootbug Lantern");
  return bits.length ? bits.join(", ") + " removed" : "no temporary buffs removed";
}

export function checkAgainstGameRows(s: Inputs): CheckRow[] {
  const result = compute(s);
  const gs = Math.max(0.0001, s.game_speed);
  const fillMin = s.banked_freebies_cap > 0 && result.info.freebiesPerHour > 0
    ? (s.banked_freebies_cap / result.info.freebiesPerHour) * 60
    : 0;
  const recharge = (label: string, seconds: number) =>
    `${label} ${n(seconds, 2)}s game / ${n(seconds / gs, 2)}s real`;

  return [
    { label: "Bomb Recharge Speed", value: `${n(s.bomb_recharge_speed, 4)}× (${removedBuffs(s)})` },
    { label: "Bomb recharge, Gem", value: recharge("", s.gem_recharge_s).trim() },
    { label: "Bomb recharge, Cherry", value: recharge("", s.cherry_recharge_s).trim() },
    { label: "Bomb recharge, Battery", value: recharge("", s.battery_recharge_s).trim() },
    { label: "Bomb recharge, D20", value: recharge("", s.d20_recharge_s).trim() },
    { label: "Game Speed", value: `${n(gs, 4)}×` },
    { label: "Lootbug Spawn Rate", value: `${n(effectiveLootbugSpawnRate(s), 2)}× with Bomb Bear` },
    { label: "Lootbugs caught / hour", value: n(result.info.lootbugsPerHour, 1) },
    { label: "Lootbug loot multiplier", value: `${n(s.lootbug_loot_mult, 2)}×` },
    { label: "Lootbug golden chance", value: `${n(s.lootbug_golden_pct, 0)}%` },
    { label: "Lootbug triple chance", value: `${n(s.lootbug_triple_pct, 0)}%` },
    { label: "Lootbug gem cost reduction", value: n(s.lootbug_cost_reduction, 0) },
    { label: "Freebie gems", value: n(s.freebie_gems, 0) },
    { label: "Freebie cooldown", value: `${n(s.freebie_timer_sec, 0)}s game / ${n(s.freebie_timer_sec / gs, 1)}s real` },
    { label: "Freebies / hour", value: n(result.info.freebiesPerHour, 1) },
    { label: "Freebie jackpot chance", value: `${n(s.jackpot_pct, 0)}%` },
    { label: "Freebie refresh chance", value: `${n(s.refresh_pct, 0)}%` },
    { label: "Freebie bank cap", value: n(s.banked_freebies_cap, 0) },
    { label: "Time to fill bank", value: `${n(fillMin, 1)} min` },
    { label: "D20 charges distributed", value: n(s.d20_charges, 0) },
    { label: "Free bomb chance", value: `${n(s.free_bomb_pct, 0)}%` },
    { label: "Cherry 3× chance", value: `${n(s.cherry3x_pct, 0)}%` },
    { label: "Drone fuel duration", value: `${n(s.fuel_duration_mult, 2)}×` },
    { label: "Drone fuel save", value: `${n(s.fuel_save_pct, 1)}%` },
  ];
}
