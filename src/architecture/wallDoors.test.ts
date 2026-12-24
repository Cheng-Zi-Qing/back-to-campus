import * as fc from "fast-check";
import { expect, it } from "vitest";
import { buildWallDoors } from "./wallDoors";

it("sets a door just outside its wall, centred on the spot, at any angle", async () => {
  await fc.assert(fc.property(fc.double({ min: 0, max: 6.28, noNaN: true }), fc.double({ min: -900, max: 900, noNaN: true }), (angle, x) => {
    const out = [Math.sin(angle), Math.cos(angle)] as const;
    const leaf = buildWallDoors([{ x, z: 7, out, floor: 3 }]).get("door")?.getAttribute("position");
    const corners = Array.from({ length: leaf?.count ?? 0 }, (_, index) => [(leaf?.getX(index) ?? 0) - x, (leaf?.getY(index) ?? 0) - 3, (leaf?.getZ(index) ?? 0) - 7] as const);
    expect(corners.length).toBeGreaterThan(0);
    for (const [dx, dy, dz] of corners) {
      expect(dx * out[0] + dz * out[1]).toBeGreaterThan(0.1);
      expect(Math.abs(dx * out[1] - dz * out[0])).toBeLessThan(1.01);
      expect(dy).toBeGreaterThan(-0.01);
    }
  }));
});
