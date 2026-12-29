import { SITE_DEFAULTS, type Inputs } from "./gems";
import { importSave } from "./save";
import latestSave from "./owner_save.json";

export const KEEGAN_SAVE = JSON.stringify(latestSave);

export const KEEGAN_IMPORT = importSave(KEEGAN_SAVE, SITE_DEFAULTS);
// Keegan buys the 10x Bomb Recharge, Relic Chest, Archaeology and Fishing Ticks gem buffs from lootbugs.
export const KEEGAN_DEFAULTS: Inputs = { ...KEEGAN_IMPORT.inputs, lootbug_buy_10x: true, lootbug_buy_relic: true, lootbug_buy_arch: true, lootbug_buy_fishing: true };
