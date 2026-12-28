import { Color, DirectionalLight } from "three";
import { describe, expect, it } from "vitest";
import type { Clothes } from "./body";
import { createFigure } from "./figure";

const PARTS = ["cap", "shades", "hair", "lips", "stripe", "shirt", "print", "shorts", "side", "rib", "sock", "shoe", "sole", "skin"] as const satisfies readonly (keyof Clothes)[];
const clothes = Object.fromEntries(PARTS.map((part) => [part, new Color(1, 1, 1).getHex()])) as Clothes;
const TICK = 1 / 120;
const SETTLES_SECONDS = 1.5;
const LONGEST_EMPTY_SECONDS = 0.05;

function shownWhile(ways: readonly ("foot" | "hawk")[]): readonly (readonly string[])[] {
  const figure = createFigure(() => 0, { clothes });
  const sun = new DirectionalLight();
  return ways.flatMap((way) => Array.from({ length: Math.round(SETTLES_SECONDS / TICK) }, () => {
    figure.follow({ motion: { way, hasBoard: false, velocity: { x: 0, y: 0, z: 0 }, thrust: { x: 0, y: 0, z: 0 }, isGrounded: way === "foot", landedAt: 0, kick: 0 }, spot: { x: 0, y: 0, z: 0 }, heading: 0, seconds: TICK }, sun);
    return ["person", "bird"].filter((name) => figure.group.getObjectByName(name)?.visible === true);
  }));
}

describe("a person becoming a hawk and back", () => {
  const frames = shownWhile(["foot", "hawk", "foot"]);

  it("never shows both bodies at once, one inside the other", () => {
    expect(frames.filter((shown) => shown.length > 1)).toHaveLength(0);
  });

  it("does not leave the place empty for longer than a blink", () => {
    expect(frames.filter((shown) => shown.length === 0).length * TICK).toBeLessThan(LONGEST_EMPTY_SECONDS * 2);
  });

  it("ends as the one that was asked for", () => {
    const perWay = frames.length / 3;
    expect([1, 2, 3].map((turn) => frames[turn * perWay - 1])).toEqual([["person"], ["bird"], ["person"]]);
  });
});
