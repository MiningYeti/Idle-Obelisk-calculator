import { compute, effectiveLootbugSpawnRate, type Inputs } from "./gems";

export type FillRow = {
  key: string;
  label: string;
  value: string;
  detail: string;
  hint: string;
  hours: number | null;
  children?: Array<{ label: string; value: string; hours: number }>;
};

export function gameSpeedForTimers(s: Inputs): number {
  const speed = Math.max(1, Math.min(10, s.game_speed));
  return speed * (s.w3_debuff ? 0.7 : 1);
}

export function cardMultiplier(level: number): number {
  const lvl = Math.trunc(level);
  if (lvl === 1) return 1.5;
  if (lvl === 2) return 2;
  if (lvl === 3) return 3;
  return 1;
}

export function chaosRechargeScale(s: Inputs): number {
  if (s.chaos_100 && !s.chaos_in_recharge) return 0.5;
  if (!s.chaos_100 && s.chaos_in_recharge) return 2;
  return 1;
}

export function bomb10xFactor(s: Inputs): number {
  const minutes = Math.max(0, compute(s).info.total10x);
  return 1 + 9 * (minutes / 60);
}

export function formatHmm(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "—";
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

export function founderIntervalMinutes(vip: number): number {
  const lvl = Math.max(1, Math.min(12, Math.trunc(vip)));
  return 60 - 2 * (lvl - 1);
}

export function bombFillHours(s: Inputs, rechargeSeconds: number, cardLevel: number): number {
  const seconds = Math.max(0.0001, rechargeSeconds) * chaosRechargeScale(s);
  const chargesPerHour = (3600 / (seconds / gameSpeedForTimers(s) / bomb10xFactor(s))) * cardMultiplier(cardLevel);
  return s.bomb_capacity / chargesPerHour;
}

export function fillTimers(s: Inputs): FillRow[] {
  const gs = gameSpeedForTimers(s);
  const rows: FillRow[] = [];

  const freebieCap = s.banked_freebies_cap;
  if (!(freebieCap > 0)) {
    rows.push({
      key: "freebie",
      label: "Freebie bank",
      value: "Cap unknown",
      detail: "reimport the save",
      hours: null,
      hint: "Includes: freebie cooldown divided by game speed, from empty to the cap.\nNot included: a guessed cap, jackpots, Stonks, and skill shards.",
    });
  } else {
    const hours = freebieCap * (s.freebie_timer_sec / gs) / 3600;
    rows.push({
      key: "freebie",
      label: "Freebie bank",
      value: formatHmm(hours),
      detail: `cap ${freebieCap} · ${s.freebie_timer_sec}s / ${gs.toFixed(2)}×`,
      hours,
      hint: `Includes: ${freebieCap} freebies × ${s.freebie_timer_sec}s cooldown ÷ game speed ${gs.toFixed(2)}×.\nNot included: instant refresh, jackpots, Stonks, and skill shards. Those do not bank extra freebies while you are away.`,
    });
  }

  const bankCap = s.lootbug_bank_cap;
  if (!s.lootbug_on) {
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: "Off",
      detail: bankCap > 0 ? `bank cap ${bankCap}` : "cap unknown",
      hours: null,
      hint: "Includes: spawn interval with Bomb Bear, divided by game speed, while lootbugs are on.\nNot included: fill time while lootbugs are turned off.",
    });
  } else if (!(bankCap > 0)) {
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: "Cap unknown",
      detail: "reimport the save",
      hours: null,
      hint: "Includes: banked lootbug cap from the save, plus the one on screen.\nNot included: a guessed cap.",
    });
  } else {
    const spawn = effectiveLootbugSpawnRate(s);
    const slots = bankCap + 1;
    const hours = slots * (20 / spawn / gs) / 60;
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: formatHmm(hours),
      detail: `${bankCap} banked + 1 · spawn ${spawn.toFixed(2)}×`,
      hours,
      hint: `Includes: ${slots} slots × 20 game minutes ÷ spawn ${spawn.toFixed(2)}×${s.bomb_bear_fueled ? " with Bomb Bear" : ""} ÷ game speed ${gs.toFixed(2)}×. A triple spawn fills one slot.\nNot included: the caught-lootbugs override, buy costs, and golden chance.`,
    });
  }

  const minutes = founderIntervalMinutes(s.vip_level);
  rows.push({
    key: "supply",
    label: "Supply drops",
    value: formatHmm(minutes / 60),
    detail: s.founder_supply_drop_on ? "crate cap 1 drop · not sped up" : "off · crate cap 1 drop",
    hours: minutes / 60,
    hint: "Includes: one uncollected Founder drop. The wiki timer is real minutes and is not divided by game speed. VIP sets the interval.\nNot included: game speed, and extra crates from double or triple rolls.",
  });

  if (!(s.bomb_capacity > 0)) {
    rows.push({
      key: "bombs",
      label: "Gem bombs",
      value: "Cap unknown",
      detail: "reimport the save",
      hours: null,
      hint: "Includes: bomb capacity from the save. The wiki cap is the maximum banked charges on each bomb.\nNot included: a guessed capacity.",
    });
  } else {
    const factor = bomb10xFactor(s);
    const chaos = s.chaos_100 ? "Chaos on" : "Chaos off";
    const bombs = [
      { label: "Gem", seconds: s.gem_recharge_s, card: s.gem_card },
      { label: "Cherry", seconds: s.cherry_recharge_s, card: s.cherry_card },
      { label: "Battery", seconds: s.battery_recharge_s, card: s.battery_card },
      { label: "D20", seconds: s.d20_recharge_s, card: s.d20_card },
    ].map((bomb) => {
      const hours = bombFillHours(s, bomb.seconds, bomb.card);
      return { label: bomb.label, value: formatHmm(hours), hours };
    });
    const earliest = bombs.reduce((best, bomb) => (bomb.hours < best.hours ? bomb : best));
    rows.push({
      key: "bombs",
      label: "Gem bombs",
      value: earliest.value,
      detail: `${earliest.label} first · cap ${Math.round(s.bomb_capacity).toLocaleString("en-US")} · 10x ×${factor.toFixed(2)}`,
      hours: earliest.hours,
      hint: `Includes: cap × recharge seconds ÷ card charges ÷ game speed ${gs.toFixed(2)}× ÷ average 10x ×${factor.toFixed(2)} from Elixir and the 10x buy. ${chaos}, already in the recharge seconds when the export had banked Chaos. Bomb Bear does not change bomb recharge.\nNot included: free-bomb chance, Battery and D20 refills, and firing. Those do not add banked charges while a bomb sits idle.`,
      children: bombs,
    });
  }

  return rows;
}

export function fillSummary(rows: FillRow[]): string {
  return rows.map((row) => `${row.label} ${row.value}`).join(" · ");
}
