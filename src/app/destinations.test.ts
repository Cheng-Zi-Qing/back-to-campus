import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { destinationsOf, facing, findDestinations, nearestFree, nearestNamed, spotBeforeSign } from "./destinations";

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

  it("names the ground someone stands on when no building is beside them", () => {
    const all = destinationsOf([], [building("Art Hall", 100)]);
    const green = { name: "The Green", ring: square(0, 0, 80) };
    expect(nearestNamed(all, { x: 60, z: 0 }, [green])?.name).toBe("The Green");
    expect(nearestNamed(all, { x: 79, z: 0 }, [green])?.name).toBe("Art Hall");
    expect(nearestNamed(all, { x: 150, z: 0 }, [green])).toBeUndefined();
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

describe("arriving at a building", () => {
  const sign = { building: 100, x: 100, z: 14, facing: [0, 1], scale: 1 } as const;
  const open = { trees: [], isBlocked: () => false };

  it("lands in front of its sign, looking at it", () => {
    const [hall] = destinationsOf([], [building("Art Hall", 100)]);
    const { stand, sign: seen } = spotBeforeSign([sign], hall ?? {}, open) ?? { stand: { x: 0, z: 0 }, sign: { x: 0, z: 0 } };
    expect(stand.x).toBeCloseTo(100);
    expect(stand.z).toBeCloseTo(19);
    expect(facing(stand, seen)).toBeCloseTo(0);
  });

  it("knows the building of a chosen place too", () => {
    const [capitol] = destinationsOf([place], [building("Old Capitol", 100)]);
    expect(spotBeforeSign([sign], capitol ?? {}, open)?.stand.z).toBeCloseTo(19);
  });

  it("has no spot when the building has no sign", () => {
    expect(spotBeforeSign([sign], { buildingId: 7 }, open)).toBeUndefined();
    expect(spotBeforeSign([sign], {}, open)).toBeUndefined();
  });

  it("steps aside when a tree or a wall is in front of the sign", () => {
    const tree = { x: 100, z: 18, crownRadius: 1.5 };
    const seen = spotBeforeSign([sign], { buildingId: 100 }, { trees: [tree], isBlocked: (x) => x < 100 })?.stand ?? { x: 0, z: 0 };
    expect(Math.hypot(seen.x - tree.x, seen.z - tree.z)).toBeGreaterThan(tree.crownRadius);
    expect(seen.x).toBeGreaterThanOrEqual(100);
    expect(seen.z).toBeGreaterThan(sign.z);
  });
});
