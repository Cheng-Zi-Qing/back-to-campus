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

  it("are told to the visitor in four hints, nothing a button on the page already does", () => {
    const hints = [...page.matchAll(/<li><b[^>]*>([^<]+)<\/b> <span data-say="(\w+)"/g)].map(([, key, says]) => [key, says]);
    expect(hints).toEqual([["W A S D", "walk"], ["Drag", "look"], ["Space / C", "fly"], ["T", "day"]]);
  });

  it("are named on the buttons that do the same", () => {
    for (const [button, action] of [["camera", "photo"], ["sound", "sound"], ["language", "language"], ["look", "look"], ["minimap", "atlas"]] as const) {
      const letter = new RegExp(`id="${button}"[^>]*data-key="(\\w)"`).exec(page)?.[1];
      expect(isKeyOf(action, `Key${letter}`), button).toBe(true);
    }
  });
});
