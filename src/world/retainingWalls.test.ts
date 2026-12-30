import { Box3, CanvasTexture, InstancedMesh, MeshStandardMaterial, Texture, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { isInsideRing } from "./rings";
import { createRetainingWalls, retainingWallDecks, retainingWallObstacles, retainingWallRings, withFilledGround } from "./retainingWalls";
import type { RetainingWall } from "./retainingWalls";

const texture = new Texture();
const canvasTexture = Object.assign(new Texture(), { isCanvasTexture: true }) as CanvasTexture;
const look = { ground: new MeshStandardMaterial(), concrete: { color: texture, normal: texture, rough: texture, gain: new Vector3(1, 1, 1), tileMeters: 2 }, stone: { color: canvasTexture, relief: canvasTexture }, brick: new MeshStandardMaterial() };
const wall: RetainingWall = { look: "stone", stations: [[10, 1, 4, 30, 0, 0], [10, 1, 4, 20, 0, 0], [10, 1, 4, 10, 0, 0]] };

describe("retaining walls", () => {
  it("stand from below the low ground to just above the high ground", () => {
    const { min, max } = new Box3().setFromObject(createRetainingWalls([wall], look));
    expect(min.y).toBeLessThan(1);
    expect(max.y).toBeGreaterThan(4);
    expect(max.y).toBeLessThan(4.2);
  });

  it("hold the ground on the left of the line", () => {
    const { min, max } = new Box3().setFromObject(createRetainingWalls([wall], look));
    expect([min.x < 8, max.x]).toEqual([true, 10]);
  });

  it("can be walked on from above but not walked through", () => {
    const [deck] = retainingWallDecks([wall]);
    expect(deck?.points.every(({ x, y }) => x < 10 && y > 4 && y < 4.1)).toBe(true);
    expect(retainingWallRings([wall]).some((ring) => isInsideRing(ring, 9.9, 20))).toBe(true);
    expect(retainingWallRings([wall]).some((ring) => isInsideRing(ring, 9, 20))).toBe(false);
  });

  it("carry a railing a metre above the high ground when they have one", () => {
    const { max } = new Box3().setFromObject(createRetainingWalls([{ ...wall, look: "brick", hasRailing: true }], look));
    expect(max.y).toBeCloseTo(5.1, 1);
  });

  it("carry a black railing where one was seen, and stay gray elsewhere", () => {
    const colorsOf = (railing: "black" | "galvanized"): number[] => {
      const found: number[] = [];
      createRetainingWalls([{ ...wall, look: "whitewash", hasRailing: true, railing }], look).traverse((part) => {
        if (part instanceof InstancedMesh && part.material instanceof MeshStandardMaterial) found.push(part.material.color.getHex());
      });
      return found;
    };
    expect(colorsOf("black")).toEqual([0x2a2c2d]);
    expect(colorsOf("galvanized")).toEqual([0xb4b9ba]);
  });

  it("raise the ground that trees behind the wall stand on", () => {
    const area = { west: 0, east: 40, north: 0, south: 40 };
    const filled = withFilledGround({ area, heightAt: () => 1 }, [wall]);
    expect([filled.heightAt(9, 20), filled.heightAt(12, 20)].map((height) => Math.round(height))).toEqual([4, 1]);
  });

  it("add nothing when a school has none", () => {
    expect(createRetainingWalls([], look).children).toEqual([]);
  });
});

describe("retaining walls as obstacles", () => {
  it("know how high each piece reaches", () => {
    const obstacles = retainingWallObstacles([wall]);
    expect(obstacles.map(({ ring }) => ring)).toEqual(retainingWallRings([wall]));
    expect(obstacles.every(({ top }) => top === 4)).toBe(true);
  });
});
