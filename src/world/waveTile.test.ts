import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { createWaveTile } from "./waveTile";

const SPECTRUM = { size: 64, longest: 3, shortest: 20, spread: 2, sharpness: 0.5 } as const;
const tile = createWaveTile(SPECTRUM, createSeededRandom(7));
const rootMeanSquare = (values: Float32Array): number => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);

describe("wave tile", () => {
  it("has crests sharper than its troughs", () => {
    expect(Math.max(...tile.heights)).toBeGreaterThan(-Math.min(...tile.heights) * 1.3);
  });

  it("runs mostly downwind", () => {
    expect(rootMeanSquare(tile.slopesX)).toBeGreaterThan(rootMeanSquare(tile.slopesZ) * 1.3);
  });

  it("meets itself at the edges", () => {
    const { size, heights } = tile;
    const jumps = (from: number, to: number): number => rootMeanSquare(Float32Array.from({ length: size }, (_, row) => (heights[row * size + from] ?? 0) - (heights[row * size + to] ?? 0)));
    expect(jumps(size - 1, 0)).toBeLessThan(jumps(30, 31) * 2);
  });

  it("is the same for the same seed", () => {
    expect(createWaveTile(SPECTRUM, createSeededRandom(7)).heights).toEqual(tile.heights);
  });
});
