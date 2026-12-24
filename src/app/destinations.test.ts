import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { destinationsOf, facing, findDestinations, nearestFree, nearestNamed } from "./destinations";

const square = (x: number, z: number, half: number): [number, number][] => [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]];
const place = { id: "old", name: "Old Capitol", note: "", detail: "crafted" as const, x: 40, z: 0, heading: 1.5, pitch: 0.1 };
const building = (name: string | null, x: number) => ({ id: x, name, ring: square(x, 0, 10), street: [x, 30] as [number, number] });

describe("destinations", () => {
  it("lists the chosen places first, then every other named building once", () => {
    const found = destinationsOf([place], [building("Old Capitol", 0), building("Zoology", 200), building("Art Hall", 100), building(null, 300)]);
    expect(found.map(({ name }) => name)).toEqual(["Old Capitol", "Art Hall", "Zoology"]);
    expect(found.map(({ isPlace }) => isPlace)).toEqual([true, false, false]);
  });

  it("shows only the places until something is typed", () => {
    const all = destinationsOf([place], [building("Art Hall", 100)]);
    expect(findDestinations(all, "  ").map(({ name }) => name)).toEqual(["Old Capitol"]);
    expect(findDestinations(all, "HALL art").map(({ name }) => name)).toEqual(["Art Hall"]);
    expect(findDestinations(all, "nothing")).toEqual([]);
  });

  it("names the building someone stands beside, not a far one", () => {
    const all = destinationsOf([], [building("Art Hall", 100), building("Zoology", 200)]);
    expect(nearestNamed(all, { x: 115, z: 0 })?.name).toBe("Art Hall");
    expect(nearestNamed(all, { x: 900, z: 0 })).toBeUndefined();
  });
});

describe("standing somewhere", () => {
  it("keeps a free spot and leaves a blocked one", async () => {
    const isBlocked = (x: number, z: number): boolean => Math.hypot(x, z) < 20;
    expect(nearestFree({ x: 50, z: 0 }, isBlocked)).toEqual({ x: 50, z: 0 });
    await fc.assert(fc.property(fc.double({ min: -19, max: 19, noNaN: true }), fc.double({ min: -5, max: 5, noNaN: true }), (x, z) => {
      const free = nearestFree({ x, z }, isBlocked);
      return free !== undefined && !isBlocked(free.x, free.z) && Math.hypot(free.x - x, free.z - z) < 45;
    }));
  });

  it("gives up when everything around is blocked", () => {
    expect(nearestFree({ x: 0, z: 0 }, () => true)).toBeUndefined();
  });

  it("faces north as zero and west as a quarter turn", () => {
    expect(facing({ x: 0, z: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(facing({ x: 0, z: 0 }, { x: -5, z: 0 })).toBeCloseTo(Math.PI / 2);
  });
});
