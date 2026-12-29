import { describe, expect, it } from "vitest";
import { checkAgainstGameRows } from "./checkPanel";
import { KEEGAN_DEFAULTS } from "./exampleSave";

function value(label: string) {
  return checkAgainstGameRows(KEEGAN_DEFAULTS).find((row) => row.label === label)?.value;
}

describe("check against your game", () => {
  it("keeps the compact panel to the few stats worth checking in game", () => {
    const rows = checkAgainstGameRows(KEEGAN_DEFAULTS);
    expect(rows).toHaveLength(5);
    expect(value("Bomb recharge speed")).toBe("18.6455× · Ice Cream removed");
    expect(value("Game speed")).toBe("4.2768×");
    expect(value("Lootbug spawn rate")).toBe("5.62× with Bear");
    expect(value("Freebie gems / bank fill")).toBe("16 gems · 74.8 min");
    expect(value("D20 charges")).toBe("52");
  });
});
