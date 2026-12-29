import { compute, effectiveLootbugSpawnRate, type Inputs } from "./gems";

export type CheckRow = { label: string; value: string };

function n(value: number, digits: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function removedBuffNote(s: Inputs): string {
  const bits: string[] = [];
  if (s.export_10x_buff) bits.push("10x Bomb Recharge");
  if (s.export_ice_cream_buff) bits.push("Ice Cream");
  if (s.export_chaos_temp_buff) bits.push("short Chaos Totem");
  if (s.export_blue_cow_buff) bits.push("Blue Cow");
  if (s.export_lantern_buff) bits.push("Lootbug Lantern");
  return bits.length ? bits.join(", ") + " removed" : "no temporary buffs removed";
}

export function bankFillMinutes(s: Inputs): number {
  const freebies = compute(s).info.freebiesPerHour;
  if (!(s.banked_freebies_cap > 0) || !(freebies > 0)) return 0;
  return (s.banked_freebies_cap / freebies) * 60;
}

export function checkAgainstGameRows(s: Inputs): CheckRow[] {
  return [
    { label: "Bomb recharge speed", value: `${n(s.bomb_recharge_speed, 4)}× · ${removedBuffNote(s)}` },
    { label: "Game speed", value: `${n(s.game_speed, 4)}×` },
    { label: "Lootbug spawn rate", value: `${n(effectiveLootbugSpawnRate(s), 2)}× with Bear` },
    { label: "Freebie gems / bank fill", value: `${n(s.freebie_gems, 0)} gems · ${n(bankFillMinutes(s), 1)} min` },
    { label: "D20 charges", value: n(s.d20_charges, 0) },
  ];
}
