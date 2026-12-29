import { describe, expect, it } from "vitest";
import { checkAgainstGameRows } from "./checkPanel";
import { KEEGAN_DEFAULTS } from "./exampleSave";

function value(label: string) {
  return checkAgainstGameRows(KEEGAN_DEFAULTS).find((row) => row.label === label)?.value;
}

describe("check against your game", () => {
  it("lists example-save stats the way the game shows them", () => {
    expect(value("Bomb Recharge Speed")).toContain("18.6455×");
    expect(value("Bomb Recharge Speed")).toContain("Ice Cream removed");
    expect(value("Bomb recharge, Gem")).toBe("16.89s game / 3.95s real");
    expect(value("Game Speed")).toBe("4.2768×");
    expect(value("Lootbug Spawn Rate")).toBe("5.62× with Bomb Bear");
    expect(value("Freebie bank cap")).toBe("50");
    expect(value("Time to fill bank")).toBe("74.8 min");
    expect(value("D20 charges distributed")).toBe("52");
    expect(value("Free bomb chance")).toBe("20%");
    expect(value("Cherry 3× chance")).toBe("11%");
  });
});
