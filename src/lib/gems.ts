// ===== ObeliskFarm math port (web/src/lib/gemev/freebieEv.ts + GemEv/Bombs/Lootbug/Drone/Items modules) =====
// Ported from the original calculator. Row totals count each gem source once.

type P = Record<string, any>;

function clamp01(x: number): number { if (!Number.isFinite(x)) return 0; return Math.max(0, Math.min(1, x)); }
function clampPositive(x: number, fallback = 0): number { if (!Number.isFinite(x)) return fallback; return Math.max(0, x); }
function clampInt(x: number, fallback = 0): number { if (!Number.isFinite(x)) return fallback; return Math.trunc(x); }
function rechargeChargeMultiplier(cardLevel: number): number {
  const lvl = clampInt(cardLevel, 0);
  if (lvl === 1) return 1.5;
  if (lvl === 2) return 2.0;
  if (lvl === 3) return 3.0;
  return 1.0;
}
function getFounderDropIntervalMinutes(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  return 60.0 - 2.0 * (lvl - 1);
}
function getSupplyDropQuantityMultiplier(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  return 1.0 + (lvl - 1) * 0.05;
}
function getDoubleDropChance(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  if (lvl < 2) return 0.0;
  return 0.12 + 0.06 * (lvl - 2);
}
function getTripleDropChance(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  if (lvl < 7) return 0.0;
  return 0.16 + 0.08 * (lvl - 7);
}
function getVIPGameSpeedBonus(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  if (lvl < 10) return 0.0;
  return (10 + (lvl - 10)) / 100.0;
}
function getGameSpeedMultiplier(p: P): number {
  const mult = "game_speed_multiplier" in p ? clampPositive(p.game_speed_multiplier, 1.0) : 1.0;
  if (mult > 1.0) return mult;
  return 1.0 + getVIPGameSpeedBonus(p);
}
function getEffectiveGameSpeedMultiplierForTime(p: P): number {
  return getGameSpeedMultiplier(p) * (p.w3_floor_debuff === true ? 0.7 : 1.0);
}
function getGameSpeedBonus(p: P): number { return getEffectiveGameSpeedMultiplierForTime(p) - 1.0; }
function getGoldenSupplyDropChance(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  if (lvl < 11) return 0.0;
  return (10 + 2 * (lvl - 11)) / 100.0;
}
function getGemBombGemChanceT12Bonus(p: P): number {
  const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
  return lvl >= 12 ? 0.005 : 0.0;
}
function getEffectiveGemBombGemChance(p: P): number {
  const base = clamp01(p.gem_bomb_gem_chance) + getGemBombGemChanceT12Bonus(p);
  return Math.min(1, base * (p.has_golden_gem_bomb ? 1.25 : 1.0));
}
function calculateExpectedRollsPerClaim(p: P): number {
  const jackpotRolls = clampPositive(p.jackpot_rolls, 5);
  const pJackpot = clamp01(p.jackpot_chance);
  return (1 - pJackpot) * 1.0 + pJackpot * jackpotRolls;
}
function calculateRefreshMultiplier(p: P): number {
  const q = clamp01(p.instant_refresh_chance);
  if (q >= 1.0) return Number.POSITIVE_INFINITY;
  return 1.0 / (1.0 - q);
}
function calculateFreebiesPerHour(p: P): number {
  const baseMinutes = clampPositive(p.freebie_timer_minutes, 7.0);
  const reductionSeconds = Math.max(0, Math.trunc(p.freebie_timer_upgrade_level ?? 0)) * 1;
  const timer = Math.max(0.1 / 60, baseMinutes - reductionSeconds / 60);
  return 60.0 / (timer / (1.0 + getGameSpeedBonus(p)));
}
function calculateFreebieChestsPerHour(p: P): number {
  return calculateFreebiesPerHour(p) * calculateExpectedRollsPerClaim(p) * calculateRefreshMultiplier(p);
}
function calculateGemsBasePerHour(p: P): number {
  return calculateFreebiesPerHour(p) * calculateRefreshMultiplier(p) * calculateExpectedRollsPerClaim(p) * clampPositive(p.freebie_gems_base, 9.0);
}
function expectedStonksRewardTierMultiplier(p: P): number {
  const ssc = clamp01(p.super_stonks_chance ?? 0);
  const usc = clamp01(p.ultra_stonks_chance ?? 0);
  const sm = clampPositive(p.super_stonks_multiplier ?? 2.0, 0);
  const um = clampPositive(p.ultra_stonks_multiplier ?? 25.0, 0);
  return (1 - ssc) * 1 + ssc * ((1 - usc) * sm + usc * sm * um);
}
function calculateStonksEvPerHour(p: P): number {
  const stonksReward = clampPositive(p.stonks_bonus_gems, 200.0) * clampPositive(p.stonks_multiplier ?? 1.0, 0);
  const sumPerClaim = clamp01(p.stonks_chance) * stonksReward * expectedStonksRewardTierMultiplier(p);
  return calculateFreebiesPerHour(p) * calculateRefreshMultiplier(p) * sumPerClaim * clampPositive(p.stonks_all_multiplier ?? 1.0, 0);
}
function calculateStonksChestsPerHour(p: P): number {
  return calculateFreebiesPerHour(p) * calculateRefreshMultiplier(p) * clamp01(p.stonks_chance) * 20 * clampPositive(p.stonks_multiplier ?? 1.0, 0) * expectedStonksRewardTierMultiplier(p) * clampPositive(p.stonks_all_multiplier ?? 1.0, 0);
}
function calculateSkillShardsEvPerHour(p: P): number {
  return calculateFreebiesPerHour(p) * calculateRefreshMultiplier(p) * calculateExpectedRollsPerClaim(p) * clamp01(p.skill_shard_chance) * clampPositive(p.skill_shard_value_gems, 12.5);
}
const STATUE_SOPRANO_CONFIG: Record<number, { freebieGiftChance: number; freebie100xChance: number }> = {
  0: { freebieGiftChance: 0, freebie100xChance: 0 },
  1: { freebieGiftChance: 0.005, freebie100xChance: 1 / 50000 },
  2: { freebieGiftChance: 0.0075, freebie100xChance: 1 / 35000 },
  3: { freebieGiftChance: 0.01, freebie100xChance: 1 / 25000 },
};
function calculateStatueSopranoGiftsPerHour(p: P): number {
  const level = Math.max(0, Math.min(3, clampInt(p.statue_soprano_level ?? 0, 0)));
  const cfg = STATUE_SOPRANO_CONFIG[level];
  if (!cfg || (cfg.freebieGiftChance === 0 && cfg.freebie100xChance === 0)) return 0;
  return calculateFreebiesPerHour(p) * calculateRefreshMultiplier(p) * (cfg.freebieGiftChance + cfg.freebie100xChance * 100);
}
function calculateObeliskMultiplier(p: P): number { return 1.0 + clampPositive(p.obelisk_level, 29) * 0.08; }
function calculateLuckyMultiplier(): number {
  const neither = (19 / 20) * (2499 / 2500);
  const threeX = (1 / 20) * (2499 / 2500);
  const fiftyX = (19 / 20) * (1 / 2500);
  const both = (1 / 20) * (1 / 2500);
  return neither * 1.0 + threeX * 3.0 + fiftyX * 50.0 + both * 150.0;
}
function getGiftRareChanceArray(obelisk: number, blackHoleUnlocked?: boolean): number[] {
  const starOk = obelisk >= 23 && obelisk <= 59;
  return [
    starOk ? 1 / 20 : 0, 1 / 40, 1 / 45,
    obelisk >= 37 ? 1 / 37 : 0, obelisk >= 18 ? 1 / 30 : 0, obelisk >= 30 ? 1 / 33 : 0, obelisk >= 37 ? 1 / 45 : 0,
    1 / 100, obelisk >= 60 ? 1 / 25 : 0, blackHoleUnlocked ? 1 / 25 : 0, obelisk >= 60 ? 1 / 30 : 0,
    obelisk >= 37 ? 1 / 175 : 0, obelisk >= 60 ? 1 / 1000 : 0, 1 / 200, 1 / 2000, 1 / 2500,
  ];
}
function getBasicRollProbability(obelisk: number, blackHoleUnlocked?: boolean): number {
  return getGiftRareChanceArray(obelisk, blackHoleUnlocked).reduce((acc, pi) => acc * (1 - pi), 1);
}
function getExpectedItemChestsPerGift(p: P): number {
  const obelisk = clampPositive(p.obelisk_level ?? 0, 0);
  return getBasicRollProbability(obelisk, p.gift_black_hole_unlocked) * (1 / 12) * 32.5 * calculateLuckyMultiplier();
}
function computeRareRollWinProbs(obelisk: number, blackHoleUnlocked?: boolean) {
  const p = getGiftRareChanceArray(obelisk, blackHoleUnlocked);
  const noReplace = p.map((_, i) => p.slice(i + 1).reduce((acc, pj) => acc * (1 - pj), 1));
  return {
    gifts3: p[1] * noReplace[1], gems80_130: p[2] * noReplace[2], droneFuel: p[4] * noReplace[4],
    skin: p[13] * noReplace[13], gildedSkin: p[14] * noReplace[14], gems15k_25k: p[8] * noReplace[8],
    frogspawn: p[9] * noReplace[9], forbiddenSushi: p[12] * noReplace[12], cosmicCandy: p[10] * noReplace[10],
  };
}
function calculateGiftEvPerGift(p: P): number {
  const obeliskMult = calculateObeliskMultiplier(p);
  const luckyMult = calculateLuckyMultiplier();
  const skillShardValue = clampPositive(p.skill_shard_value_gems, 12.5);
  const chancePerItem = 1.0 / 12.0;
  const obelisk = clampPositive(p.obelisk_level, 0);
  const probBasicRoll = getBasicRollProbability(obelisk, p.gift_black_hole_unlocked);
  const baseRollGems = probBasicRoll * chancePerItem * (30.0 + 35.0 + 120.0);
  const baseRollShards = probBasicRoll * chancePerItem * 3.5 * skillShardValue;
  const itemChestsEv = probBasicRoll * chancePerItem * 32.5 * (p.gift_item_chest_value ?? 0);
  const chaosTotemEv = p.gift_chaos_totem_100_from_bombs ? 0 : probBasicRoll * chancePerItem * 12.5 * (p.gift_chaos_totem_value_per_totem ?? 0);
  const fishingTickEv = p.gift_fishing_unlocked ? probBasicRoll * chancePerItem * (p.gift_fishing_tick_value ?? 0) : 0;
  const chargeMagnetEv = !p.gift_fishing_unlocked ? probBasicRoll * chancePerItem * 16.0 * (p.gift_charge_magnet_value_per_magnet ?? 0) : 0;
  const rare = computeRareRollWinProbs(obelisk, p.gift_black_hole_unlocked);
  const gemsPerFuel = p.gift_drone_fuel_gems_per_fuel ?? 5;
  const rareGemsEv = rare.gems80_130 * 105.0 * obeliskMult * luckyMult;
  const droneFuelEv = rare.droneFuel * (5 + 2 * obelisk) * gemsPerFuel * luckyMult;
  const skinEv = rare.skin * 105.0 * luckyMult;
  const gems15k25kEv = rare.gems15k_25k * 20000.0 * luckyMult;
  const frogspawnEv = rare.frogspawn * 1.5 * (p.gift_frogspawn_gem_value ?? 0);
  const forbiddenSushiEv = rare.forbiddenSushi * (p.gift_forbidden_sushi_gem_value ?? 0);
  const cosmicCandyEv = rare.cosmicCandy * 1.5 * (p.gift_cosmic_candy_gem_value ?? 0);
  const recursiveCoeff = rare.gifts3 * 3.0 * luckyMult + rare.gildedSkin * 25.0 * luckyMult;
  const A = baseRollGems * obeliskMult * luckyMult + baseRollShards * obeliskMult * luckyMult + itemChestsEv * luckyMult + chaosTotemEv * luckyMult
    + chargeMagnetEv * luckyMult + fishingTickEv * luckyMult + rareGemsEv + droneFuelEv + skinEv + gems15k25kEv + frogspawnEv + forbiddenSushiEv + cosmicCandyEv;
  if (recursiveCoeff >= 1.0) return A * 10.0;
  return A / (1.0 - recursiveCoeff);
}
function calculateStatueSopranoGiftEvPerHour(p: P): number {
  const g = calculateStatueSopranoGiftsPerHour(p);
  if (g <= 0) return 0;
  return g * calculateGiftEvPerGift(p);
}
export function cratesPerSupplyDrop(doubleChance: number, tripleChance: number): number {
  const crates = (1 + clamp01(doubleChance)) * (1 + 2 * clamp01(tripleChance));
  return Math.min(6, crates);
}
function founderCrates(p: P) {
  const founderDropsPerHour = 60.0 / getFounderDropIntervalMinutes(p);
  const expectedCrates = cratesPerSupplyDrop(getDoubleDropChance(p), getTripleDropChance(p));
  return { founderDropsPerHour, cratesPerHour: founderDropsPerHour * expectedCrates, eventsPerHour: founderDropsPerHour * expectedCrates };
}
function getFounderSupplyDropPerHour(p: P) {
  const zero = { itemChestsPerHour: 0, cherryChargesPerHour: 0, fuelPerHour: 0, fishingTicksPerHour: 0, frogspawnPerHour: 0, butteryLobsterPerHour: 0 };
  if (!p.founder_enabled) return zero;
  const { eventsPerHour } = founderCrates(p);
  const goldenMult = 1.0 + 4.0 * getGoldenSupplyDropChance(p);
  const obelisk = Math.max(0, Math.trunc(p.obelisk_level ?? 0));
  const useWiki = typeof p.founder_worlds_unlocked === "number" && p.founder_worlds_unlocked >= 1 && p.founder_worlds_unlocked <= 4;
  const w = useWiki ? Math.max(1, Math.min(4, Math.trunc(p.founder_worlds_unlocked ?? 2))) : 1;
  let itemChestsPerDrop: number, cherryPerDrop: number, fuelPerDrop: number, fishingPerDrop: number;
  if (useWiki) {
    itemChestsPerDrop = 2 * w;
    cherryPerDrop = Math.max(50, 5 * w * obelisk);
    fuelPerDrop = 1 * w;
    fishingPerDrop = 0.5 * (p.founder_fishing_tick_reduction ?? 0);
  } else {
    const qtyMult = getSupplyDropQuantityMultiplier(p);
    const lvl = Math.max(1, Math.min(12, clampInt(p.vip_lounge_level, 3)));
    itemChestsPerDrop = 6 * qtyMult;
    cherryPerDrop = 315 + (lvl - 1) * 135;
    fuelPerDrop = 3 * qtyMult;
    fishingPerDrop = 16 + (lvl - 1) * 4;
  }
  return {
    itemChestsPerHour: eventsPerHour * itemChestsPerDrop * goldenMult,
    cherryChargesPerHour: eventsPerHour * cherryPerDrop * goldenMult,
    fuelPerHour: eventsPerHour * fuelPerDrop * goldenMult,
    fishingTicksPerHour: eventsPerHour * fishingPerDrop * goldenMult,
    frogspawnPerHour: p.lootfrogs_unlocked ? eventsPerHour * (1 / 500) * 5 * goldenMult : 0,
    butteryLobsterPerHour: eventsPerHour * (1 / 1500) * 5 * goldenMult,
  };
}
function calculateGemBombGemsPerHour(p: P, extraClicksPerBomb?: number | { gem?: number; cherry?: number; battery?: number; d20?: number }): number {
  let extra = { gem: 0, cherry: 0, battery: 0, d20: 0 };
  if (typeof extraClicksPerBomb === "number") extra = { gem: extraClicksPerBomb, cherry: extraClicksPerBomb, battery: extraClicksPerBomb, d20: extraClicksPerBomb };
  else if (extraClicksPerBomb) extra = { gem: extraClicksPerBomb.gem ?? 0, cherry: extraClicksPerBomb.cherry ?? 0, battery: extraClicksPerBomb.battery ?? 0, d20: extraClicksPerBomb.d20 ?? 0 };
  const gameSpeedBonus = getGameSpeedBonus(p);
  const bomb10xMinPerHour = typeof p.bomb_recharge_10x_min_per_hour === "number" ? Math.max(0, p.bomb_recharge_10x_min_per_hour) : 0;
  const bomb10xFactor = 1.0 + 9.0 * (bomb10xMinPerHour / 60.0);
  const chaosTotemUptime = Math.max(0, Math.min(1, p.chaos_totem_uptime ?? 0));
  const chaosTotemFactor = 1.0 + chaosTotemUptime;
  const effectiveRecharge = (baseSeconds: number): number => clampPositive(baseSeconds, 1) / (1.0 + gameSpeedBonus) / bomb10xFactor / chaosTotemFactor;
  const freeBombMult = 1.0 / (1.0 - clamp01(p.free_bomb_chance));
  const gemClicks0 = (3600.0 / effectiveRecharge(p.gem_bomb_recharge_seconds)) * rechargeChargeMultiplier(p.gem_bomb_recharge_card_level) * freeBombMult + extra.gem;
  const cherryClicks0 = (3600.0 / effectiveRecharge(p.cherry_bomb_recharge_seconds)) * rechargeChargeMultiplier(p.cherry_bomb_recharge_card_level) * freeBombMult + extra.cherry;
  const batteryClicks0 = (3600.0 / effectiveRecharge(p.battery_bomb_recharge_seconds)) * rechargeChargeMultiplier(p.battery_bomb_recharge_card_level) * freeBombMult + extra.battery;
  const d20Clicks0 = (3600.0 / effectiveRecharge(p.d20_bomb_recharge_seconds)) * rechargeChargeMultiplier(p.d20_bomb_recharge_card_level) * freeBombMult + extra.d20;
  const totalBombTypes = Math.max(2, clampInt(p.total_bomb_types, 12));
  const targetsExcludingSelf = totalBombTypes - 1;
  const batteryRefillPerClick = clampPositive(p.battery_bomb_charges_per_charge, 2.0) / targetsExcludingSelf;
  const d20RefillPerClick = (clamp01(p.d20_bomb_refill_chance) * clampPositive(p.d20_bomb_charges_distributed, 42)) / targetsExcludingSelf;
  const cherryEffectMult = 1.0 + 2.0 * clamp01(p.cherry_bomb_triple_charge_chance);
  const bombCycle = p.bomb_cycle === "late" ? "late" : "early";
  let gemTotal = gemClicks0, cherryTotal = cherryClicks0, batteryTotal = batteryClicks0, d20Total = d20Clicks0;
  for (let iter = 0; iter < 100; iter += 1) {
    const effectiveBattery = bombCycle === "early" ? batteryTotal + cherryTotal * (cherryEffectMult - 1) : batteryTotal;
    const gemNew = gemClicks0 + effectiveBattery * batteryRefillPerClick + d20Total * d20RefillPerClick;
    const cherryNew = cherryClicks0 + effectiveBattery * batteryRefillPerClick + d20Total * d20RefillPerClick;
    const batteryNew = batteryClicks0 + d20Total * d20RefillPerClick;
    const d20New = d20Clicks0 + effectiveBattery * batteryRefillPerClick;
    const change = Math.abs(gemNew - gemTotal) + Math.abs(cherryNew - cherryTotal) + Math.abs(batteryNew - batteryTotal) + Math.abs(d20New - d20Total);
    gemTotal = gemNew; cherryTotal = cherryNew; batteryTotal = batteryNew; d20Total = d20New;
    if (change < 0.01) break;
  }
  const totalGemBombClicks = bombCycle === "late" ? gemTotal + cherryTotal * cherryEffectMult : gemTotal;
  return totalGemBombClicks * getEffectiveGemBombGemChance(p);
}
function calculateChargeMagnetGemsPerHour(p: P, chargesPerMagnet = 20): number {
  return calculateGemBombGemsPerHour(p, chargesPerMagnet) - calculateGemBombGemsPerHour(p, 0);
}
function calculateCherryChargesGemsPerHour(p: P, charges: number): number {
  if (charges <= 0 || !Number.isFinite(charges)) return 0;
  if ((p.bomb_cycle === "late" ? "late" : "early") === "late") return calculateGemBombGemsPerHour(p, { cherry: charges }) - calculateGemBombGemsPerHour(p, 0);
  return calculateGemBombGemsPerHour(p, { battery: charges }) - calculateGemBombGemsPerHour(p, 0);
}
function calculateFounderGemsPerHour(p: P): number {
  if (!p.founder_enabled) return 0;
  const { cratesPerHour } = founderCrates(p);
  const qtyMult = getSupplyDropQuantityMultiplier(p);
  const goldenMult = 1.0 + 4.0 * getGoldenSupplyDropChance(p);
  const w = p.founder_worlds_unlocked != null ? Math.max(1, Math.min(4, Math.trunc(p.founder_worlds_unlocked))) : 0;
  const gemsPerDropBase = w >= 1 && p.founder_worlds_unlocked != null ? 10 * w : clampPositive(p.founder_gems_base, 30.0) * qtyMult;
  const baseGems = cratesPerHour * gemsPerDropBase * goldenMult;
  const bonusGems = cratesPerHour * clamp01(p.founder_gems_chance) * (50.0 + 10.0 * clampPositive(p.obelisk_level, 29)) * qtyMult;
  const rareGemsJackpot = cratesPerHour * (1.0 / 100.0) * (50.0 + 10.0 * clampPositive(p.obelisk_level, 0));
  const giftGems = cratesPerHour * (1.0 / 1234.0) * 10.0 * calculateGiftEvPerGift(p);
  const mythicChestEv = cratesPerHour * (1 / 2000) * (p.founder_mythic_chest_gem_value ?? 0);
  const megaJackpotGems = cratesPerHour * (1 / 69696) * 1000;
  const megaJackpotRelicEv = cratesPerHour * (1 / 69696) * 100 * (p.founder_relic_chest_gem_value ?? 0);
  const megaJackpotDivineEv = cratesPerHour * (1 / 69696) * 1 * (p.founder_divine_chest_gem_value ?? 0);
  const sd = getFounderSupplyDropPerHour(p);
  const cherryGems = calculateCherryChargesGemsPerHour(p, sd.cherryChargesPerHour);
  const fuelGems = sd.fuelPerHour * (p.gift_drone_fuel_gems_per_fuel ?? 0);
  const fishingTickGems = sd.fishingTicksPerHour * (p.founder_fishing_tick_gem_value ?? 0);
  return baseGems + bonusGems + rareGemsJackpot + giftGems + mythicChestEv + megaJackpotGems + megaJackpotRelicEv + megaJackpotDivineEv + cherryGems + fuelGems + fishingTickGems;
}
function getFreebieEvPerClaim(p: P): number {
  const f = calculateFreebiesPerHour(p);
  if (f <= 0) return 0;
  return (calculateGemsBasePerHour(p) + calculateStonksEvPerHour(p) + calculateSkillShardsEvPerHour(p) + calculateStatueSopranoGiftEvPerHour(p)) / f;
}


// ===== Calculator inputs =====
export type Inputs = {
  game_speed: number; obelisk_level: number; w3_debuff: boolean;
  freebie_gems: number; freebie_timer_sec: number; jackpot_pct: number; refresh_pct: number;
  skill_shards_on: boolean; skill_shard_pct: number;
  stonks_on: boolean; stonks_pct: number; stonks_mult: number; super_stonks_pct: number; super_stonks_mult: number;
  ultra_stonks_pct: number; ultra_stonks_mult: number; stonks_all_mult: number;
  soprano_level: number; banked_freebies_cap: number;
  founder_on: boolean; founder_supply_drop_on: boolean; lobster_jackpot_on: boolean; charge_magnets_on: boolean; vip_level: number; worlds_unlocked: number;
  free_bomb_pct: number; cherry3x_pct: number; bomb_recharge_speed: number;
  bomb_recharge_export_speed: number; game_speed_export: number; lootbug_spawn_export: number;
  export_bear_fueled: boolean; bear_grade_export: number;
  export_uptime_10x: number; export_uptime_ice_cream: number; export_uptime_chaos: number;
  export_uptime_blue_cow: number; export_uptime_lantern: number; export_uptime_charge_magnet: number;
  export_10x_detected: boolean; export_ice_cream_detected: boolean;
  export_chaos_banked_detected: boolean; export_chaos_temp_detected: boolean;
  export_blue_cow_detected: boolean; export_lantern_detected: boolean;
  export_10x_buff: boolean; export_ice_cream_buff: boolean;
  export_chaos_temp_buff: boolean; export_blue_cow_buff: boolean; export_lantern_buff: boolean;
  gem_recharge_s: number; cherry_recharge_s: number; battery_recharge_s: number; d20_recharge_s: number;
  gem_card: number; cherry_card: number; battery_card: number; d20_card: number;
  gem_bomb_pct: number; golden_gem_bomb: boolean; d20_charges: number; d20_refill_pct: number;
  bomb_cycle: string; founder_bomb: boolean; veinmorph_bomb: boolean; megabomb: boolean; chaos_100: boolean;
  chaos_in_recharge: boolean;
  items_per_chest: number; chaos_obtain_pct: number; chaos_duration_min: number;
  lootbug_on: boolean; lootbug_spawn_rate: number; lootbug_triple_pct: number; lootbug_golden_pct: number;
  lootbug_bank_cap: number; bomb_capacity: number;
  lootbug_loot_mult: number; lootbug_cost_reduction: number; lootbug_buy_10x: boolean; lootbug_buy_chests: boolean; lootbug_buy_cherry: boolean; lootbug_buy_relic: boolean; lootbug_buy_arch: boolean; lootbug_buy_fishing: boolean; lootbug_caught_ph: number;
  bomb_bear_fueled: boolean; bear_grade: number;
  elixir_on: boolean; elixir_fueled: boolean; elixir_grade: number; elixir_suit: number; fishing_unlocked: boolean;
  elixir_crit_chance: number; elixir_crit_mult: number;
  bear_on_fueled_cost: boolean; starburst_fueled: boolean; starburst_grade: number;
  frogger_fueled: boolean; frogger_grade: number; chain_fueled: boolean; chain_grade: number;
  midas_fueled: boolean; midas_grade: number; veinseeker_fueled: boolean; veinseeker_grade: number;
  void_fueled: boolean; void_grade: number; angler_fueled: boolean; angler_grade: number; prism_fueled: boolean; prism_grade: number;
  fuel_duration_mult: number; fuel_save_pct: number;
  lootfrog_gems_ph: number; extra_gems_ph: number;
  frogger_on: boolean; frogger_suit: number; lootfrogs_unlocked: boolean; black_hole_level: number;
  lootfrog_loot_mult: number; lootfrog_triple_pct: number; lootfrog_10x_pct: number; lootfrog_capacity: number; lootfrog_golden_pct: number; lootfrog_golden_mult: number; lootfrog_big_pct: number; lootfrog_big_mult: number; lootfrog_massive_pct: number; lootfrog_massive_mult: number;
};

export const SITE_DEFAULTS: Inputs = {
  game_speed: 1, obelisk_level: 29, w3_debuff: false,
  freebie_gems: 9, freebie_timer_sec: 420, jackpot_pct: 8, refresh_pct: 5,
  skill_shards_on: true, skill_shard_pct: 12,
  stonks_on: true, stonks_pct: 1, stonks_mult: 1, super_stonks_pct: 0, super_stonks_mult: 2,
  ultra_stonks_pct: 0, ultra_stonks_mult: 25, stonks_all_mult: 1,
  soprano_level: 0, banked_freebies_cap: 0,
  founder_on: false, founder_supply_drop_on: false, lobster_jackpot_on: true, charge_magnets_on: true, vip_level: 3, worlds_unlocked: 2,
  free_bomb_pct: 16, cherry3x_pct: 0, bomb_recharge_speed: 0,
  bomb_recharge_export_speed: 0, game_speed_export: 0, lootbug_spawn_export: 0,
  export_bear_fueled: false, bear_grade_export: 0,
  export_uptime_10x: 0, export_uptime_ice_cream: 0, export_uptime_chaos: 0,
  export_uptime_blue_cow: 0, export_uptime_lantern: 0, export_uptime_charge_magnet: 0,
  export_10x_detected: false, export_ice_cream_detected: false,
  export_chaos_banked_detected: false, export_chaos_temp_detected: false,
  export_blue_cow_detected: false, export_lantern_detected: false,
  export_10x_buff: false, export_ice_cream_buff: false,
  export_chaos_temp_buff: false, export_blue_cow_buff: false, export_lantern_buff: false,
  gem_recharge_s: 46, cherry_recharge_s: 48, battery_recharge_s: 31, d20_recharge_s: 36,
  gem_card: 0, cherry_card: 0, battery_card: 0, d20_card: 0,
  gem_bomb_pct: 3, golden_gem_bomb: false, d20_charges: 42, d20_refill_pct: 5,
  bomb_cycle: "early", founder_bomb: true, veinmorph_bomb: true, megabomb: false, chaos_100: true,
  chaos_in_recharge: true,
  items_per_chest: 1, chaos_obtain_pct: 4.6, chaos_duration_min: 2.5,
  lootbug_on: true, lootbug_spawn_rate: 1, lootbug_triple_pct: 0, lootbug_golden_pct: 0,
  lootbug_bank_cap: 0, bomb_capacity: 0,
  lootbug_loot_mult: 1, lootbug_cost_reduction: 0, lootbug_buy_10x: true, lootbug_buy_chests: false, lootbug_buy_cherry: false, lootbug_buy_relic: false, lootbug_buy_arch: false, lootbug_buy_fishing: false, lootbug_caught_ph: 0,
  bomb_bear_fueled: false, bear_grade: 0,
  elixir_on: false, elixir_fueled: false, elixir_grade: 0, elixir_suit: 0, fishing_unlocked: true,
  elixir_crit_chance: 0, elixir_crit_mult: 3,
  bear_on_fueled_cost: false, starburst_fueled: false, starburst_grade: 0,
  frogger_fueled: false, frogger_grade: 0, chain_fueled: false, chain_grade: 0,
  midas_fueled: false, midas_grade: 0, veinseeker_fueled: false, veinseeker_grade: 0,
  void_fueled: false, void_grade: 0, angler_fueled: false, angler_grade: 0, prism_fueled: false, prism_grade: 0,
  fuel_duration_mult: 1, fuel_save_pct: 0,
  lootfrog_gems_ph: 0, extra_gems_ph: 0,
  frogger_on: false, frogger_suit: 8, lootfrogs_unlocked: true, black_hole_level: -1,
  lootfrog_loot_mult: 1, lootfrog_triple_pct: 0, lootfrog_10x_pct: 0, lootfrog_capacity: 5, lootfrog_golden_pct: 0, lootfrog_golden_mult: 2, lootfrog_big_pct: 0, lootfrog_big_mult: 5, lootfrog_massive_pct: 0, lootfrog_massive_mult: 3,
};

// Lootbug buff tables (lib/lootbug/constants.ts)
const FREE_W = { gems2: 30, chest1: 35, total: 30 + 35 + 5 + 20 + 15 + 20 + 15 + 16 + 20 };
const GEM_W = { chest3: 18, cherry: 20, bomb10x: 8, relic: 10, arch: 10, fishing: 10, total: 18 + 10 + 20 + 24 + 20 + 24 + 8 + 16 + 20 + 10 + 10 };
// Gem buff base costs (lib/lootbug/constants.ts, matches wiki): cost paid = max(0, cost - cost reduction), free on golden lootbugs.
const GEM_COST = { relic: 15, arch: 25, fishing: 35, cherry: 15, chests: 15, bomb10x: 15 };

export type DroneFuel = { key: string; label: string; base: number; per: number; grade: keyof Inputs; on: keyof Inputs };
export const DRONE_FUELS: DroneFuel[] = [
  { key: "elixir", label: "Elixir", base: 210, per: 10.5, grade: "elixir_grade", on: "elixir_fueled" },
  { key: "bear", label: "Bomb Bear", base: 240, per: 12, grade: "bear_grade", on: "bomb_bear_fueled" },
  { key: "starburst", label: "Starburst", base: 140, per: 7, grade: "starburst_grade", on: "starburst_fueled" },
  { key: "frogger", label: "Frogger", base: 180, per: 9, grade: "frogger_grade", on: "frogger_fueled" },
  { key: "chain", label: "Chain Bomber", base: 220, per: 11, grade: "chain_grade", on: "chain_fueled" },
  // Midas and Prism are not modeled by ObeliskFarm; fuel durations below are from the wiki.
  { key: "midas", label: "Midas", base: 200, per: 10, grade: "midas_grade", on: "midas_fueled" },
  { key: "prism", label: "Prism", base: 70, per: 3.5, grade: "prism_grade", on: "prism_fueled" },
  { key: "void", label: "Void", base: 180, per: 9, grade: "void_grade", on: "void_fueled" },
  { key: "veinseeker", label: "Veinseeker", base: 160, per: 8, grade: "veinseeker_grade", on: "veinseeker_fueled" },
  { key: "angler", label: "Angler", base: 180, per: 9, grade: "angler_grade", on: "angler_fueled" },
];

export function bombBearSpawnMult(grade: number): number {
  return 1 + (30 + 3 * Math.max(0, grade)) / 100;
}

export function effectiveLootbugSpawnRate(s: Inputs): number {
  const base = Math.max(0.0001, s.lootbug_spawn_rate);
  return s.bomb_bear_fueled ? base * bombBearSpawnMult(s.bear_grade) : base;
}

function applyChaosRecharge(s: Inputs, p: P) {
  // Stored recharge seconds already include Chaos only when chaos_in_recharge is set.
  // Turning the toggle off removes that doubling. Turning it on adds Chaos when the
  // stored seconds do not already include it.
  let scale = 1;
  if (s.chaos_100 && !s.chaos_in_recharge) scale = 0.5;
  if (!s.chaos_100 && s.chaos_in_recharge) scale = 2;
  if (scale === 1) return;
  p.gem_bomb_recharge_seconds *= scale;
  p.cherry_bomb_recharge_seconds *= scale;
  p.battery_bomb_recharge_seconds *= scale;
  p.d20_bomb_recharge_seconds *= scale;
}

function buildParams(s: Inputs): P {
  const founder = s.founder_supply_drop_on;
  const p: P = {
    founder_enabled: founder,
    freebie_gems_base: s.freebie_gems,
    freebie_timer_minutes: s.freebie_timer_sec / 60,
    freebie_timer_upgrade_level: 0,
    game_speed_multiplier: Math.max(1, Math.min(10, s.game_speed)),
    w3_floor_debuff: s.w3_debuff,
    skill_shard_chance: s.skill_shards_on ? s.skill_shard_pct / 100 : 0,
    skill_shard_value_gems: 12.5,
    stonks_chance: s.stonks_on ? s.stonks_pct / 100 : 0,
    stonks_bonus_gems: 200,
    stonks_multiplier: s.stonks_mult,
    super_stonks_chance: s.super_stonks_pct / 100,
    super_stonks_multiplier: s.super_stonks_mult,
    ultra_stonks_chance: s.ultra_stonks_pct / 100,
    ultra_stonks_multiplier: s.ultra_stonks_mult,
    stonks_all_multiplier: s.stonks_all_mult,
    jackpot_chance: s.jackpot_pct / 100,
    jackpot_rolls: 5,
    instant_refresh_chance: s.refresh_pct / 100,
    vip_lounge_level: s.vip_level,
    founder_gems_base: 10,
    founder_gems_chance: 0.01,
    founder_worlds_unlocked: founder ? Math.max(1, Math.min(4, Math.trunc(s.worlds_unlocked))) : undefined,
    obelisk_level: s.obelisk_level,
    free_bomb_chance: Math.min(0.99, s.free_bomb_pct / 100),
    bomb_cycle: s.bomb_cycle === "late" ? "late" : "early",
    gem_bomb_recharge_card_level: s.gem_card, cherry_bomb_recharge_card_level: s.cherry_card,
    battery_bomb_recharge_card_level: s.battery_card, d20_bomb_recharge_card_level: s.d20_card,
    gem_bomb_recharge_seconds: s.gem_recharge_s, gem_bomb_gem_chance: s.gem_bomb_pct / 100, has_golden_gem_bomb: s.golden_gem_bomb,
    cherry_bomb_recharge_seconds: s.cherry_recharge_s, cherry_bomb_triple_charge_chance: s.cherry3x_pct / 100,
    battery_bomb_recharge_seconds: s.battery_recharge_s, battery_bomb_charges_per_charge: 2,
    d20_bomb_recharge_seconds: s.d20_recharge_s, d20_bomb_refill_chance: s.d20_refill_pct / 100, d20_bomb_charges_distributed: s.d20_charges,
    statue_soprano_level: s.soprano_level,
    gift_drone_fuel_gems_per_fuel: 5,
    gift_fishing_unlocked: s.fishing_unlocked,
    lootfrogs_unlocked: false,
    gift_black_hole_unlocked: false,
  };
  const includeFounder = s.founder_bomb;
  p.total_bomb_types = 10 + (includeFounder ? 1 : 0) + (s.veinmorph_bomb ? 1 : 0) + (s.megabomb ? 1 : 0);
  return p;
}

// Frogger: ObeliskFarm web/src/modules/drone/Drone.tsx.
// Weighted gem-equivalent rewards / 196: gems, fuel (5 gems each) and skill points (125 gems each).
const LOOTFROG_TOTAL_WEIGHT = 196;
const LOOTFROG_BASE_EV = (70 * 75 + 40 * 112.5 + 2 * 250 + 4 * 225 + 2 * 2000) / LOOTFROG_TOTAL_WEIGHT;

function calculateFrogger(s: Inputs, p: P, gsTime: number) {
  const fueled = s.frogger_fueled;
  const active = s.frogger_on || fueled;
  const suit = Math.max(0, Math.min(20, Number(s.frogger_suit) || 0));
  const grade = Math.max(0, Number(s.frogger_grade) || 0);
  const intervalGame = Math.max(0.1, 30 - suit * 1.5);
  const autofires = active ? 3600 / (intervalGame / gsTime) : 0;
  const spawnPct = Math.min(grade * 0.003, 0.135);
  const perTrigger = 1 + 2 * clamp01(s.lootfrog_triple_pct / 100) + 9 * clamp01(s.lootfrog_10x_pct / 100);
  const frogsPerHour = fueled && s.lootfrogs_unlocked ? autofires * (spawnPct / 100) * perTrigger : 0;
  const goldenPct = clamp01(s.lootfrog_golden_pct / 100);
  const bigPct = clamp01(s.lootfrog_big_pct / 100);
  const massivePct = clamp01(s.lootfrog_massive_pct / 100);
  const golden = 1 + goldenPct * (Math.max(0, s.lootfrog_golden_mult) - 1);
  // Massive frogs replace a portion of Big frogs (wiki). ObeliskFarm has no Massive term.
  // Assume the Massive multiplier applies on top of the Big multiplier.
  const massive = Math.max(0, s.lootfrog_big_mult) * Math.max(0, s.lootfrog_massive_mult);
  const big = 1 + bigPct * ((1 - massivePct) * Math.max(0, s.lootfrog_big_mult) + massivePct * massive - 1);
  const rewardMult = Math.max(0, s.lootfrog_loot_mult) * golden * big;
  const cap = Math.max(0, Math.min(Number(s.lootfrog_capacity) || 0, LOOTFROG_TOTAL_WEIGHT - 1));
  // Frogspawn gives capacity Lootfrogs, which can themselves give Frogspawn.
  const evPerFrog = LOOTFROG_BASE_EV * LOOTFROG_TOTAL_WEIGHT / (LOOTFROG_TOTAL_WEIGHT - cap) * rewardMult;
  const calculated = frogsPerHour * evPerFrog;

  let bombs = 0;
  let bombsPerHour = 0;
  if (active) {
    const types = Math.max(2, Math.min(13, Number(p.total_bomb_types) || 12));
    const base = calculateGemBombGemsPerHour(p, 0);
    const kinds: Array<"gem" | "cherry" | "battery" | "d20"> = ["gem", "cherry", "battery", "d20"];
    const marginal = kinds.reduce(
      (sum, k) => sum + calculateGemBombGemsPerHour(p, { [k]: 1 }) - base, 0);
    bombsPerHour = autofires * (fueled ? 5 + grade : 1);
    bombs = Math.max(0, bombsPerHour / types * marginal);
  }
  return { active, intervalGame, spawnPct, frogsPerHour, evPerFrog, calculated, bombs, bombsPerHour };
}

export type Source = { key: string; label: string; perHour: number; note?: string };
export type BuyKey = "lootbug_buy_chests" | "lootbug_buy_10x" | "lootbug_buy_relic" | "lootbug_buy_arch" | "lootbug_buy_fishing";
export const CHARGE_MAGNET_CHANCE = 0.02275;

export type BuyOffer = {
  key: BuyKey;
  label: string;
  gemValued: boolean;
  buysPerHour: number;
  costPerHour: number;
  returnPerHour: number;
  netPerHour: number;
  rewardPerHour: number;
  rewardText: string;
};
export type Result = { sources: Source[]; total: number; info: Record<string, number>; buys: BuyOffer[] };

function computeCore(s: Inputs): Omit<Result, "buys"> {
  const p = buildParams(s);
  applyChaosRecharge(s, p);
  const gsTime = getEffectiveGameSpeedMultiplierForTime(p);

  // Drone: Elixir 10x bomb recharge min/h
  const interval = Math.max(1, 360 - Math.max(0, Math.min(20, Math.round(s.elixir_suit))) * 15) / gsTime;
  const numBuffs = s.fishing_unlocked ? 10 : 9;
  const fuelMult = s.elixir_fueled ? 1 + (60 + s.elixir_grade * 6) / 100 : 1;
  const critMult = s.elixir_crit_chance > 0 ? 1 + 0.1 * (s.elixir_crit_mult - 1) : 1;
  const b10 = (60 * fuelMult) / gsTime * critMult;
  const drone10x = s.elixir_on ? Math.min(60, (b10 / (numBuffs * interval)) * 60) : 0;

  // Drone fuel cost (gems/h), 5 gems per fuel
  const save = Math.max(0, Math.min(1, s.fuel_save_pct / 100));
  let droneFuel = 0;
  let froggerFuel = 0;
  for (const d of DRONE_FUELS) {
    if (!s[d.on] || d.base <= 0) continue;
    if (d.key === "elixir" && !s.elixir_on) continue; // ObeliskFarm charges fuel only for equipped drones
    const grade = Number(s[d.grade]) || 0;
    const gameSec = Math.round((d.base + grade * d.per) * Math.max(0.01, s.fuel_duration_mult));
    const real = gameSec / gsTime;
    if (real > 0) {
      const cost = (3600 / real) * (1 - save) * 5;
      droneFuel += cost;
      if (d.key === "frogger") froggerFuel = cost;
    }
  }

  // Lootbug
  const bearMult = s.bomb_bear_fueled ? bombBearSpawnMult(s.bear_grade) : 1;
  const spawnMult = effectiveLootbugSpawnRate(s);
  const spawnMinReal = 20 / spawnMult / gsTime;
  const spawnsPerHour = s.lootbug_on ? 60 / spawnMinReal : 0;
  const lootbugsComputed = spawnsPerHour * (1 + 2 * clamp01(s.lootbug_triple_pct / 100));
  const caughtOverride = Number(s.lootbug_caught_ph) || 0;
  const lootbugsPerHour = s.lootbug_on && caughtOverride > 0 ? caughtOverride : lootbugsComputed;
  const lm = Math.max(0, s.lootbug_loot_mult);
  const golden = clamp01(s.lootbug_golden_pct / 100);
  const lbGems = lootbugsPerHour * (FREE_W.gems2 / FREE_W.total) * 2 * lm;
  const lb10xMin = ((lootbugsPerHour * (GEM_W.bomb10x / GEM_W.total)) * 2 * lm) / gsTime;
  const lbChests = lootbugsPerHour * (FREE_W.chest1 / FREE_W.total) * lm
    + (s.lootbug_buy_chests ? lootbugsPerHour * (GEM_W.chest3 / GEM_W.total) * 3 * lm : 0);
  let lbCost = 0;
  if (s.lootbug_buy_10x) lbCost += lootbugsPerHour * (GEM_W.bomb10x / GEM_W.total) * Math.max(0, GEM_COST.bomb10x - s.lootbug_cost_reduction) * (1 - golden);
  if (s.lootbug_buy_chests) lbCost += lootbugsPerHour * (GEM_W.chest3 / GEM_W.total) * Math.max(0, GEM_COST.chests - s.lootbug_cost_reduction) * (1 - golden);
  // Non-gem gem buffs Keegan buys: only their gem cost is counted (ObeliskFarm assigns them no gem value).
  const lbPaid = (1 - golden);
  const relicCost = s.lootbug_buy_relic ? lootbugsPerHour * (GEM_W.relic / GEM_W.total) * Math.max(0, GEM_COST.relic - s.lootbug_cost_reduction) * lbPaid : 0;
  const archCost = s.lootbug_buy_arch ? lootbugsPerHour * (GEM_W.arch / GEM_W.total) * Math.max(0, GEM_COST.arch - s.lootbug_cost_reduction) * lbPaid : 0;
  const fishingCost = s.lootbug_buy_fishing ? lootbugsPerHour * (GEM_W.fishing / GEM_W.total) * Math.max(0, GEM_COST.fishing - s.lootbug_cost_reduction) * lbPaid : 0;
  lbCost += relicCost + archCost + fishingCost;
  const lb10xCounted = s.lootbug_buy_10x ? lb10xMin : 0;

  const total10x = lb10xCounted + drone10x;
  p.bomb_recharge_10x_min_per_hour = total10x;

  // Chaos Totem uptime from Items (depends on chests, which depend on gifts, which depend on chest value)
  const itemsPerChest = Math.max(0, s.items_per_chest);
  const giftsFreebie = calculateStatueSopranoGiftsPerHour(p);
  const founderDrops = p.founder_enabled ? 60 / getFounderDropIntervalMinutes(p) : 0;
  const giftsFounder = p.founder_enabled ? founderDrops * (1 / 1234) * 10 : 0;
  const giftChests = (giftsFreebie + giftsFounder) * getExpectedItemChestsPerGift(p);
  const sd = getFounderSupplyDropPerHour(p);
  const chests = calculateFreebieChestsPerHour(p) + (s.stonks_on ? calculateStonksChestsPerHour(p) : 0) + lbChests + giftChests + sd.itemChestsPerHour;
  // Chaos is applied only through bomb recharge seconds. Item-drop uptime is not
  // stacked on top: the always-running toggle is the Chaos control.
  p.chaos_totem_uptime = 0;

  const bombBase = calculateGemBombGemsPerHour(p);
  // Golden lootbugs grant +100 Cherry Charges. That free roll is not a gem buy.
  const cherryCharges = lootbugsPerHour * (GEM_W.cherry / GEM_W.total) * golden * 100 * lm;
  const cherryGems = calculateCherryChargesGemsPerHour(p, cherryCharges);
  const bomb = bombBase + cherryGems;
  const chaosImpact = s.chaos_100
    ? Math.max(0, bombBase - calculateGemBombGemsPerHour({ ...p, gem_bomb_recharge_seconds: p.gem_bomb_recharge_seconds * 2, cherry_bomb_recharge_seconds: p.cherry_bomb_recharge_seconds * 2, battery_bomb_recharge_seconds: p.battery_bomb_recharge_seconds * 2, d20_bomb_recharge_seconds: p.d20_bomb_recharge_seconds * 2 }))
    : 0;
  const valuePerMagnet = calculateChargeMagnetGemsPerHour(p, 20);
  // Item-chest Charge Magnets are counted in the Charge Magnets row, and Chaos Totem
  // value is already inside Gem Bombs. Do not also pay those out through gift EV.
  p.gift_item_chest_value = 0;
  p.gift_chaos_totem_100_from_bombs = true;
  p.gift_chaos_totem_value_per_totem = 0;
  p.gift_charge_magnet_value_per_magnet = !s.fishing_unlocked ? valuePerMagnet : undefined;

  const gemsBase = calculateGemsBasePerHour(p);
  const statueGifts = calculateStatueSopranoGiftEvPerHour(p);
  const stonks = calculateStonksEvPerHour(p);
  const shards = calculateSkillShardsEvPerHour(p);
  const founderGems = s.founder_supply_drop_on ? calculateFounderGemsPerHour(p) : 0;
  const chargeMagnet = s.charge_magnets_on ? chests * itemsPerChest * CHARGE_MAGNET_CHANCE * valuePerMagnet : 0;
  const lbChestEv = lbChests * itemsPerChest * CHARGE_MAGNET_CHANCE * valuePerMagnet;
  const bomb10xImpact = bombBase - calculateGemBombGemsPerHour({ ...p, bomb_recharge_10x_min_per_hour: 0 });
  const lb10xEv = total10x > 0 ? bomb10xImpact * (lb10xCounted / total10x) : 0;
  // 10x boost stays in Gem Bombs. Lootbug chest magnets stay in Charge Magnets.
  // Direct lootbug gems are income. Buy spend is its own cost row.
  const lobster = s.founder_supply_drop_on && s.lobster_jackpot_on
    ? sd.butteryLobsterPerHour * Math.max(0, s.banked_freebies_cap) * getFreebieEvPerClaim(p)
    : 0;

  const frogger = calculateFrogger(s, p, gsTime);
  const lootfrogOverride = Number(s.lootfrog_gems_ph) || 0;
  const lootfrogGems = frogger.active ? (lootfrogOverride > 0 ? lootfrogOverride : frogger.calculated) : 0;

  const sources: Source[] = [
    { key: "freebie", label: "Freebie gems", perHour: gemsBase },
    { key: "stonks", label: "Stonks", perHour: stonks },
    { key: "shards", label: "Skill shards (gem value)", perHour: shards },
    { key: "gifts", label: "Gifts from Statue of Soprano", perHour: statueGifts },
    { key: "founder", label: "Founder supply drop", perHour: founderGems },
    { key: "lobster", label: "Founder Buttery Lobster jackpot", perHour: lobster },
    { key: "bombs", label: "Gem Bombs", perHour: bomb },
    { key: "magnet", label: "Charge Magnets from item chests", perHour: chargeMagnet },
    { key: "lootbug", label: "Lootbugs", perHour: lbGems },
    { key: "lootbug_buys", label: "Lootbug buys", perHour: -lbCost },
    ...(s.lootfrogs_unlocked ? [{ key: "lootfrog", label: "Lootfrogs (Frogger drone)", perHour: lootfrogGems }] : []),
    { key: "frogger_bombs", label: "Bombs from Frogger drone", perHour: frogger.bombs },
    { key: "fuel", label: "Drone fuel cost", perHour: -droneFuel },
    { key: "extra", label: "Other gems (manual)", perHour: s.extra_gems_ph },
  ];
  const total = sources.reduce((a, b) => a + b.perHour, 0);
  return {
    sources, total,
    info: {
      freebiesPerHour: calculateFreebiesPerHour(p), effectiveTimerSec: (s.freebie_timer_sec) / gsTime, drone10x, lb10xMin: lb10xCounted, total10x,
      droneFuel, chaosUptime: s.chaos_100 ? 1 : 0, chests, lootbugsPerHour, bearMult, giftEv: calculateGiftEvPerGift(p),
      totalBombTypes: p.total_bomb_types, lbGems, lbCost, lbChestEv, lb10xEv, chaosImpact, relicCost, archCost, fishingCost,
      froggerFuel, lootfrogsPerHour: frogger.frogsPerHour, lootfrogEvPerFrog: frogger.evPerFrog,
      lootfrogCalculated: frogger.calculated, froggerBombsPerHour: frogger.bombsPerHour, lootfrogSpawnPct: frogger.spawnPct,
      cherryGems,
    },
  };
}

function buyCostPerHour(s: Inputs, key: BuyKey, lootbugsPerHour: number, golden: number): number {
  const paid = lootbugsPerHour * (1 - golden);
  if (key === "lootbug_buy_chests") return paid * (GEM_W.chest3 / GEM_W.total) * Math.max(0, GEM_COST.chests - s.lootbug_cost_reduction);
  if (key === "lootbug_buy_10x") return paid * (GEM_W.bomb10x / GEM_W.total) * Math.max(0, GEM_COST.bomb10x - s.lootbug_cost_reduction);
  if (key === "lootbug_buy_relic") return paid * (GEM_W.relic / GEM_W.total) * Math.max(0, GEM_COST.relic - s.lootbug_cost_reduction);
  if (key === "lootbug_buy_arch") return paid * (GEM_W.arch / GEM_W.total) * Math.max(0, GEM_COST.arch - s.lootbug_cost_reduction);
  return paid * (GEM_W.fishing / GEM_W.total) * Math.max(0, GEM_COST.fishing - s.lootbug_cost_reduction);
}

function buyWeight(key: BuyKey): number {
  if (key === "lootbug_buy_chests") return GEM_W.chest3;
  if (key === "lootbug_buy_10x") return GEM_W.bomb10x;
  if (key === "lootbug_buy_relic") return GEM_W.relic;
  if (key === "lootbug_buy_arch") return GEM_W.arch;
  return GEM_W.fishing;
}

function buyReward(s: Inputs, key: BuyKey, buysPerHour: number): { rewardPerHour: number; rewardText: string } {
  const lm = Math.max(0, s.lootbug_loot_mult);
  const gs = Math.max(1, Math.min(10, s.game_speed)) * (s.w3_debuff ? 0.7 : 1);
  const n = (value: number, digits: number) => value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (key === "lootbug_buy_chests") {
    const rewardPerHour = buysPerHour * 3 * lm;
    return { rewardPerHour, rewardText: `${n(rewardPerHour, 1)} item chests/h` };
  }
  if (key === "lootbug_buy_relic") {
    const rewardPerHour = buysPerHour * 1 * lm;
    return { rewardPerHour, rewardText: `${n(rewardPerHour, 1)} relic chests/h` };
  }
  if (key === "lootbug_buy_arch") {
    // Wiki base before Ascension. Highest stage is not in ExportStats, so the ascension formula is not applied.
    const seconds = buysPerHour * 600 * lm;
    return { rewardPerHour: seconds / 3600, rewardText: `${n(seconds / 3600, 2)} h archaeology/h` };
  }
  if (key === "lootbug_buy_fishing") {
    const rewardPerHour = buysPerHour * 12 * lm;
    return { rewardPerHour, rewardText: `${n(rewardPerHour, 1)} fishing ticks/h` };
  }
  const minutes = (buysPerHour * 2 * lm) / gs;
  return { rewardPerHour: buysPerHour, rewardText: `${n(buysPerHour, 2)} procs/h · ${n(minutes, 1)} min of 10x/h` };
}

export function compute(s: Inputs): Result {
  const base = computeCore(s);
  const golden = Math.max(0, Math.min(1, s.lootbug_golden_pct / 100));
  const lootbugsPerHour = base.info.lootbugsPerHour;
  const offers: Array<[BuyKey, string, boolean]> = [
    ["lootbug_buy_chests", "+3 Item Chests", true],
    ["lootbug_buy_10x", "10× Bomb Recharge", true],
    ["lootbug_buy_relic", "Relic Chest", false],
    ["lootbug_buy_arch", "Archaeology", false],
    ["lootbug_buy_fishing", "Fishing Ticks", false],
  ];
  const buys = offers.map(([key, label, gemValued]) => {
    const costPerHour = buyCostPerHour(s, key, lootbugsPerHour, golden);
    const on = computeCore({ ...s, [key]: true });
    const off = computeCore({ ...s, [key]: false });
    const returnPerHour = gemValued ? (on.total - off.total) + costPerHour : 0;
    const buysPerHour = lootbugsPerHour * (buyWeight(key) / GEM_W.total);
    const reward = buyReward(s, key, buysPerHour);
    return {
      key,
      label,
      gemValued,
      buysPerHour,
      costPerHour,
      returnPerHour,
      netPerHour: returnPerHour - costPerHour,
      rewardPerHour: reward.rewardPerHour,
      rewardText: reward.rewardText,
    };
  });
  return { ...base, buys };
}

export function roundTenth(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

export function incomeAndSpend(sources: Array<{ perHour: number }>, total: number) {
  const income = sources.reduce((sum, source) => sum + Math.max(0, source.perHour), 0);
  const spend = sources.reduce((sum, source) => sum + Math.max(0, -source.perHour), 0);
  let incomeShown = roundTenth(income);
  let spendShown = roundTenth(spend);
  const totalShown = roundTenth(total);
  if (roundTenth(incomeShown - spendShown) !== totalShown) {
    spendShown = roundTenth(incomeShown - totalShown);
    if (spendShown < 0) {
      spendShown = roundTenth(spend);
      incomeShown = roundTenth(totalShown + spendShown);
    }
  }
  return { income, spend, incomeShown, spendShown, totalShown };
}
