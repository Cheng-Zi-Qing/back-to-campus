import * as fc from "fast-check";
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

  it("is the highest foot that any single bed gives, wherever the beds lie", () => {
    const anyBed = fc.record({ x: fc.integer({ min: -60, max: 60 }), z: fc.integer({ min: -60, max: 60 }), y: fc.double({ min: 0.5, max: 2.5, noNaN: true }) }).map(({ x, z, y }): Deck => ({ kind: "path", isFloor: true, width: 6, points: [{ x, y, z }, { x: x + 20, y, z: z + 5 }] }));
    const ground = { heightAt: (_x: number, _z: number) => 1 };
    fc.assert(fc.property(fc.array(anyBed, { minLength: 1, maxLength: 12 }), fc.integer({ min: -70, max: 90 }), fc.integer({ min: -70, max: 75 }), (beds, x, z) => {
      const feet = beds.map((bed) => plantFooting(ground, [bed]).heightAt(x, z));
      expect(plantFooting(ground, beds).heightAt(x, z)).toBe(Math.max(...feet));
    }));
  });
});
