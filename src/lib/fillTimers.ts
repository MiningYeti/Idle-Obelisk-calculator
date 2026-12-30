import { compute, effectiveLootbugSpawnRate, type Inputs } from "./gems";

export type FillRow = {
  key: string;
  label: string;
  value: string;
  detail: string;
  hint: string;
  children?: Array<{ label: string; value: string }>;
};

function gameSpeed(s: Inputs): number {
  const speed = Math.max(1, Math.min(10, s.game_speed));
  return speed * (s.w3_debuff ? 0.7 : 1);
}

function cardMultiplier(level: number): number {
  const lvl = Math.trunc(level);
  if (lvl === 1) return 1.5;
  if (lvl === 2) return 2;
  if (lvl === 3) return 3;
  return 1;
}

function chaosScale(s: Inputs): number {
  if (s.chaos_100 && !s.chaos_in_recharge) return 0.5;
  if (!s.chaos_100 && s.chaos_in_recharge) return 2;
  return 1;
}

export function formatHmm(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "—";
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

function founderIntervalMinutes(vip: number): number {
  const lvl = Math.max(1, Math.min(12, Math.trunc(vip)));
  return 60 - 2 * (lvl - 1);
}

export function fillTimers(s: Inputs): FillRow[] {
  const result = compute(s);
  const gs = gameSpeed(s);
  const rows: FillRow[] = [];

  const freebieCap = s.banked_freebies_cap;
  const freebies = result.info.freebiesPerHour;
  if (!(freebieCap > 0)) {
    rows.push({
      key: "freebie",
      label: "Freebie bank",
      value: "Cap unknown",
      detail: "reimport the save",
      hint: "Includes: time from an empty bank to the freebie cap, after game speed.\nNot included: a guessed cap. The save or the Banked freebie cap field is required.",
    });
  } else if (!(freebies > 0)) {
    rows.push({
      key: "freebie",
      label: "Freebie bank",
      value: "—",
      detail: `cap ${freebieCap}`,
      hint: "Includes: freebie claims filling the bank.\nNot included: instant claims already sitting in the bank.",
    });
  } else {
    rows.push({
      key: "freebie",
      label: "Freebie bank",
      value: formatHmm(freebieCap / freebies),
      detail: `cap ${freebieCap}`,
      hint: "Includes: freebie claims at your timer, game speed, and W3 debuff, from empty to the cap.\nNot included: jackpot rolls, Stonks, and skill shards. Those change gems, not how fast the bank fills.",
    });
  }

  const bankCap = s.lootbug_bank_cap;
  if (!s.lootbug_on) {
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: "Off",
      detail: bankCap > 0 ? `bank cap ${bankCap}` : "cap unknown",
      hint: "Includes: lootbug spawns filling the bank while Include lootbugs is on.\nNot included: fill time while lootbugs are turned off.",
    });
  } else if (!(bankCap > 0)) {
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: "Cap unknown",
      detail: "reimport the save",
      hint: "Includes: the banked lootbug cap from the save, plus the one lootbug on screen.\nNot included: a guessed cap.",
    });
  } else {
    const spawnMult = effectiveLootbugSpawnRate(s);
    const spawnMinReal = 20 / spawnMult / gs;
    const spawnsPerHour = 60 / spawnMinReal;
    const slots = bankCap + 1;
    rows.push({
      key: "lootbug",
      label: "Lootbugs",
      value: formatHmm(slots / spawnsPerHour),
      detail: `${bankCap} banked + 1 on screen`,
      hint: "Includes: spawn events after game speed and Bomb Bear, from empty to the banked cap plus the lootbug on screen. A triple spawn fills one slot.\nNot included: the caught-lootbugs override, buy costs, and golden chance.",
    });
  }

  const minutes = founderIntervalMinutes(s.vip_level);
  rows.push({
    key: "supply",
    label: "Supply drops",
    value: formatHmm(minutes / 60),
    detail: s.founder_supply_drop_on ? "crate cap 1 drop" : "off · crate cap 1 drop",
    hint: "Includes: one uncollected Founder drop. The wiki timer is not affected by game speed. VIP sets the interval.\nNot included: extra crates from double or triple rolls. Those change crate count, not how soon the next drop can appear.",
  });

  const bombCap = s.bomb_capacity;
  if (!(bombCap > 0)) {
    rows.push({
      key: "bombs",
      label: "Gem bombs",
      value: "Cap unknown",
      detail: "reimport the save",
      hint: "Includes: bomb capacity from the save. Each modeled bomb uses that same cap.\nNot included: a guessed capacity.",
    });
  } else {
    const bomb10xMin = result.info.total10x;
    const bomb10xFactor = 1 + 9 * (Math.max(0, bomb10xMin) / 60);
    const scale = chaosScale(s);
    const bombs = [
      { label: "Gem", seconds: s.gem_recharge_s, card: s.gem_card },
      { label: "Cherry", seconds: s.cherry_recharge_s, card: s.cherry_card },
      { label: "Battery", seconds: s.battery_recharge_s, card: s.battery_card },
      { label: "D20", seconds: s.d20_recharge_s, card: s.d20_card },
    ].map((bomb) => {
      const real = (Math.max(0.0001, bomb.seconds) * scale) / gs / bomb10xFactor;
      const perHour = (3600 / real) * cardMultiplier(bomb.card);
      return { label: bomb.label, hours: bombCap / perHour };
    });
    const earliest = bombs.reduce((best, bomb) => (bomb.hours < best.hours ? bomb : best));
    rows.push({
      key: "bombs",
      label: "Gem bombs",
      value: formatHmm(earliest.hours),
      detail: `${earliest.label} first · cap ${Math.round(bombCap).toLocaleString("en-US")}`,
      hint: "Includes: natural recharge for Gem, Cherry, Battery, and D20, with cards, Chaos, game speed, and average 10x. The time shown is the first bomb to reach capacity.\nNot included: Battery and D20 refills, free-bomb chance, and firing. Those change charges only while bombs are being used.",
      children: bombs.map((bomb) => ({ label: bomb.label, value: formatHmm(bomb.hours) })),
    });
  }

  return rows;
}

export function fillSummary(rows: FillRow[]): string {
  return rows.map((row) => `${row.label} ${row.value}`).join(" · ");
}
