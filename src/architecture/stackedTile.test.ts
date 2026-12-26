import { describe, expect, it } from "vitest";
import { stackedTiles } from "./stackedTile";

const tiles = stackedTiles(() => 0.5, { hue: 8, saturation: 20, light: [50, 54], joint: "#998877", tileMeters: 0.3 });

describe("tiles laid in straight columns", () => {
  it("lines up every row with the row below", () => {
    const columns = new Set(tiles.map(({ x }) => x));
    const rows = new Set(tiles.map(({ y }) => y));
    expect(tiles).toHaveLength(columns.size * rows.size);
    expect(columns).toEqual(rows);
  });

  it("closes without a cut tile where the picture repeats", () => {
    const last = tiles.at(-1);
    expect((last?.x ?? 0) + (last?.width ?? 0)).toBeCloseTo(2048, 6);
  });

  it("keeps the lightness inside its range", () => {
    expect(tiles.every(({ light }) => light >= 50 && light <= 54)).toBe(true);
  });
});
