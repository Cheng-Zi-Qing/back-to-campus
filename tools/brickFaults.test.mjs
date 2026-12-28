import { describe, expect, it } from "vitest";
import { brickFaults, brickOf, closeFaults, faceOf, lightIn } from "./brickFaults.mjs";

const SIZE = { width: 72, height: 60 };
const shadeOf = (cell) => { const value = Math.sin(cell * 127.1 + 11.7) * 43758.5453; return value - Math.floor(value); };
const wall = ({ apart = 0.1, tile = 1000, upright = 0.2 } = {}) => ({
  ...SIZE,
  light: Float64Array.from({ length: SIZE.width * SIZE.height }, (_, index) => {
    const [x, y] = [index % SIZE.width, Math.floor(index / SIZE.width)];
    const course = Math.floor(y / 4);
    const along = x + (course % 2) * 6;
    const brick = 0.4 * (1 + apart * (shadeOf((Math.floor(along / 12) % tile) + (course % (tile * 2)) * 31) - 0.5));
    if (y % 4 === 0) return brick * 1.2;
    return along % 12 === 0 ? brick * (1 + upright) : brick;
  }),
});
const photo = brickOf(wall());
const wallsWith = (ours) => Array.from({ length: 8 }, () => ({ place: "hall", view: "front", photo, ours }));

describe("brick beside photos", () => {
  it("accepts a wall like the one in the photo", () => {
    expect(brickFaults(wallsWith(photo))).toEqual([]);
  });

  it("reports a wall whose bricks differ too much", () => {
    expect(brickFaults(wallsWith(brickOf(wall({ apart: 1 }))))[0]).toContain("too patchy");
  });

  it("reports a wall without any differences", () => {
    expect(brickFaults(wallsWith({ ...photo, uneven: photo.uneven / 3 }))[0]).toContain("too even");
  });

  it("reports a picture laid side by side", () => {
    expect(brickOf(wall({ apart: 0.6, tile: 2 })).repeat).toBeGreaterThan(0.9);
    expect(brickOf(wall({ apart: 0.6 })).repeat).toBeLessThan(0.75);
  });

  it("reports upright joints that cannot be seen", () => {
    expect(brickFaults(wallsWith(brickOf(wall({ upright: 0 })))).some((fault) => fault.includes("upright joints"))).toBe(true);
  });

  it("does not judge by a handful of walls", () => {
    expect(brickFaults(wallsWith(photo).slice(0, 3))).toHaveLength(1);
  });

  it("cuts the wall out of the picture", () => {
    const pixels = new Uint8ClampedArray(10 * 10 * 4).fill(0);
    for (let pixel = 55; pixel < 58; pixel++) pixels.fill(255, pixel * 4, pixel * 4 + 4);
    const { light, width, height } = lightIn(pixels, { width: 10, height: 10 }, [50, 50, 80, 60]);
    expect([width, height]).toEqual([3, 1]);
    expect(Array.from(light, (value) => Math.round(value))).toEqual([1, 1, 1]);
  });
});

describe("brick from close by", () => {
  const face = (grain) => faceOf({ width: 140, height: 140, light: Float64Array.from({ length: 140 * 140 }, (_, index) => (index % 140 === 0 ? 0.9 : 0.3 * (1 + grain * (shadeOf(index) - 0.5)))) });

  it("reports faces as flat as paint", () => {
    expect(closeFaults([{ place: "hall", face: face(0.05) }], face(0.6))[0]).toContain("too flat");
  });

  it("accepts faces like those of real brick", () => {
    expect(closeFaults([{ place: "hall", face: face(0.5) }], face(0.6))).toEqual([]);
  });

  it("does not take joints for a rough face", () => {
    expect(face(0)).toBeCloseTo(0);
  });
});
