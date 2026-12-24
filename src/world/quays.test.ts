import { Box3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createQuays, quayDecks } from "./quays";
import type { Quay } from "./quays";

const LEVEL = -6;
const texture = new Texture();
const look = { waterLevel: LEVEL, paving: new MeshStandardMaterial(), concrete: { color: texture, normal: texture, rough: texture, gain: new Vector3(1, 1, 1), tileMeters: 2 } };
const northbound: Quay = [[50, 2, 40], [50, 2, 0]];

describe("quay walls", () => {
  it("face the water on the right of the line and reach below it", () => {
    const { min, max } = new Box3().setFromObject(createQuays([northbound], look));
    expect(max.x).toBeGreaterThan(50);
    expect(max.x - 50).toBeLessThan(50 - min.x);
    expect(min.y).toBeLessThan(LEVEL);
    expect(max.y).toBeCloseTo(2, 1);
  });

  it("can be walked on up to the edge", () => {
    const [deck] = quayDecks([northbound]);
    expect(deck?.points.every(({ y }) => Math.abs(y - 2) < 0.1)).toBe(true);
  });

  it("add nothing where the shore is soft", () => {
    expect(createQuays([], look).children).toEqual([]);
  });
});
