import { describe, expect, it } from "vitest";
import { patchIn, stoneFaults, stoneOf } from "./stoneFaults.mjs";

const SIZE = { width: 40, height: 40 };
const WHOLE = [0, 0, 100, 100];
const pictureOf = (colorAt) => Uint8ClampedArray.from({ length: SIZE.width * SIZE.height * 4 }, (_, index) => {
  const pixel = Math.floor(index / 4);
  return index % 4 === 3 ? 255 : colorAt(pixel % SIZE.width, Math.floor(pixel / SIZE.width))[index % 4];
});
const seen = (colorAt) => patchIn(pictureOf(colorAt), SIZE, WHOLE);
const paving = seen(() => [180, 180, 180]);
const stained = (blue) => (x) => (Math.floor(x / 8) % 2 === 0 ? [180, 180, blue] : [170, 170, blue - 8]);
const photo = stoneOf(seen(stained(178)), paving);
const wallsWith = (ours) => Array.from({ length: 8 }, () => ({ place: "hall", view: "front", material: "concrete", isStained: true, photo, ours }));

describe("stone and concrete beside photos", () => {
  it("accepts a wall like the one in the photo", () => {
    expect(stoneFaults(wallsWith(photo))).toEqual([]);
  });

  it("reports walls that are too yellow beside the paving", () => {
    expect(stoneFaults(wallsWith(stoneOf(seen(stained(130)), paving)))[0]).toContain("too yellow");
  });

  it("does not mind a photo that is yellow as a whole", () => {
    const yellowish = stoneOf(seen((x) => { const [red, green, blue] = stained(178)(x); return [red, green, blue * 0.8]; }), seen(() => [180, 180, 144]));
    expect(yellowish.yellow).toBeCloseTo(photo.yellow, 1);
  });

  it("reports a wall without a stain", () => {
    expect(stoneFaults(wallsWith(stoneOf(seen(() => [175, 175, 173]), paving))).some((fault) => fault.includes("too clean"))).toBe(true);
  });

  it("does not take light that falls off evenly for a stain", () => {
    expect(stoneOf(seen((x) => [120 + x, 120 + x, 120 + x]), paving).stains).toBeLessThan(photo.stains / 2);
  });

  it("does not judge by a handful of walls", () => {
    expect(stoneFaults(wallsWith(photo).slice(0, 3))).toHaveLength(1);
  });
});
