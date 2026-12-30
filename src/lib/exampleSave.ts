import { SITE_DEFAULTS, type Inputs } from "./gems";
import { importSave } from "./save";
import latestSave from "./owner_save.json";

export const KEEGAN_SAVE = JSON.stringify(latestSave);

export const KEEGAN_IMPORT = importSave(KEEGAN_SAVE, SITE_DEFAULTS);
// Keegan buys the 10x Bomb Recharge, Relic Chest, Archaeology and Fishing Ticks gem buffs from lootbugs.
// Cards and VIP are not in the export. Load example uses his real Polychrome cards and VIP 5.
export const KEEGAN_DEFAULTS: Inputs = {
  ...KEEGAN_IMPORT.inputs,
  lootbug_buy_10x: true,
  lootbug_buy_relic: true,
  lootbug_buy_arch: true,
  lootbug_buy_fishing: true,
  gem_card: 3,
  cherry_card: 3,
  battery_card: 3,
  d20_card: 3,
  vip_level: 5,
};
