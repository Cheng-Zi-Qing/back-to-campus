import { describe, expect, it } from "vitest";
import type { Deck } from "./bridges";
import { plantFooting } from "./plantFooting";

const bedAt = (y: number): Deck => ({ kind: "path", isFloor: true, width: 2, points: [{ x: 0, y, z: 0 }, { x: 6, y, z: 0 }] });
const footIn = (deck: Deck, x = 3): number => plantFooting({ heightAt: (_x: number, _z: number) => 1 }, [deck]).heightAt(x, 0);

describe("where a plant has its foot", () => {
  it("is on the soil of a bed that lies higher than the ground", () => {
    expect(footIn(bedAt(1.4))).toBe(1.4);
  });

  it("is on the ground beside the bed, where the ground is higher, and below a storey", () => {
    expect([footIn(bedAt(1.4), 9), footIn(bedAt(0.8)), footIn(bedAt(5))]).toEqual([1, 1, 1]);
  });

  it("does not climb onto a bridge", () => {
    const { isFloor: _, ...bridge } = bedAt(1.4);
    expect(footIn(bridge)).toBe(1);
  });
});
