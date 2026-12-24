import { describe, expect, it } from "vitest";
import page from "../../map.html?raw";
import { isKeyOf, KEYS } from "./keys";

describe("the keys", () => {
  it("fly as in other games: space goes up, C goes down", () => {
    expect(isKeyOf("up", "Space")).toBe(true);
    expect(isKeyOf("down", "KeyC")).toBe(true);
    expect(isKeyOf("time", "Space")).toBe(false);
  });

  it("give every key one action only", () => {
    const codes = Object.values(KEYS).flat();
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("are the ones the page tells the visitor", () => {
    expect(page).toMatch(/spaceKey">Space<\/b> <span data-say="flyUp"/);
    for (const [key, says] of [["C", "flyDown"], ["T", "day"], ["F", "photo"], ["M", "overhead"], ["N", "map"], ["V", "sound"]]) expect(page).toContain(`<b>${key}</b> <span data-say="${says}"`);
  });
});
