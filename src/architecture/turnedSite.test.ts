import * as fc from "fast-check";
import { BoxGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createTurnedSite } from "./turnedSite";

const meters = fc.double({ min: -80, max: 80, noNaN: true });
const turn = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });

describe("a building turned on its site", () => {
  it("moves plan points and geometry to the same place", async () => {
    await fc.assert(fc.property(meters, meters, turn, (x, z, angle) => {
      const site = createTurnedSite({ center: { x: 12, z: -40 }, turn: angle });
      const spot = site.spotAt({ x, z });
      const moved = new Vector3(x, 0, z).applyMatrix4(site.matrix);
      expect(moved.x).toBeCloseTo(spot.x, 6);
      expect(moved.z).toBeCloseTo(spot.z, 6);
    }));
  });

  it("keeps distances", async () => {
    await fc.assert(fc.property(meters, meters, turn, (x, z, angle) => {
      const site = createTurnedSite({ center: { x: 5, z: 6 }, turn: angle });
      const spot = site.spotAt({ x, z });
      expect(Math.hypot(spot.x - 5, spot.z - 6)).toBeCloseTo(Math.hypot(x, z), 6);
    }));
  });

  it("leaves the parts it was given alone", () => {
    const box = new BoxGeometry(2, 2, 2);
    const before = Array.from(box.getAttribute("position").array);
    createTurnedSite({ center: { x: 9, z: 9 }, turn: 1 }).place(new Map([["box", box]]));
    expect(Array.from(box.getAttribute("position").array)).toEqual(before);
  });
});
