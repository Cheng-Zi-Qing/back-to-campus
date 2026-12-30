import { Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addLeaningSlab, addPlankedWall, plankUv, plankZones, pointOnPlanes } from "./plankedWall";
import type { PlankedWall } from "./plankedWall";

const NORTH: PlankedWall = {
  from: { x: 0, z: 0 }, to: { x: 12, z: 0 }, foot: 1, lean: 0.2, heightAt: (along) => 6 + 0.02 * (along - 6) ** 2,
  start: { at: 0, slope: 0.2 }, end: { at: 12, slope: -0.2 }, peaks: [3, 6, 9.2], spread: 0.27,
};
const areaOf = (outline: readonly (readonly [number, number])[]): number => Math.abs(outline.reduce((sum, [x, y], index) => {
  const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [x, y];
  return sum + x * nextY - nextX * y;
}, 0)) / 2;
const built = (wall: PlankedWall): BufferGeometry => {
  const kit = createMeshKit<FacadeMaterial>();
  addPlankedWall(kit, wall, "redPanel");
  return kit.build().get("redPanel") as BufferGeometry;
};
const normalsOf = (geometry: BufferGeometry): readonly Vector3[] => Array.from({ length: geometry.getAttribute("normal").count }, (_, index) => new Vector3().fromBufferAttribute(geometry.getAttribute("normal"), index));

describe("a leaning wall of planks in triangles", () => {
  it.each([["triangles that meet", [3, 6, 9.2]], ["triangles apart", [2, 10]], ["one triangle", [6]], ["no triangle", []]])("covers the whole wall once, with %s", (_, peaks) => {
    const zones = plankZones({ ...NORTH, peaks });
    const whole = Array.from({ length: 4800 }, (__, index) => {
      const along = (index + 0.5) / 400;
      const height = Math.min(NORTH.heightAt(along), along / 0.2, (12 - along) / 0.2);
      return height / 400;
    }).reduce((sum, part) => sum + part, 0);
    expect(zones.reduce((sum, { outline }) => sum + areaOf(outline), 0)).toBeCloseTo(whole, 0);
    expect(zones.filter(({ isSlanted }) => isSlanted)).toHaveLength(peaks.length);
  });
  it("leans inward as it rises", () => {
    expect(pointOnPlanes(NORTH, [6, 0]).toArray()).toEqual([6, 1, 0]);
    expect(pointOnPlanes(NORTH, [6, 5]).toArray()).toEqual([6, 6, 1]);
    expect(pointOnPlanes(NORTH, [6, 0], 0.3).z).toBeLessThan(-0.29);
  });
  it("faces outward and a little up", () => {
    for (const normal of normalsOf(built(NORTH))) {
      expect(normal.z).toBeLessThan(-0.9);
      expect(normal.y).toBeGreaterThan(0.1);
    }
  });
  it("lays the planks of a triangle along the edge on the viewer's left, the others upright", () => {
    const { heightAt, spread } = NORTH;
    const spots = [[6 + spread * heightAt(6), 0], [6, heightAt(6)]] as const;
    const [low = 0, peak = 0] = spots.map((spot) => plankUv(NORTH, spot, true)[0]);
    expect(low).toBeCloseTo(peak);
    expect(plankUv(NORTH, [6, 0], false)[0]).toBe(plankUv(NORTH, [6, 5], false)[0]);
  });
  it("puts a slab with thickness on the leaning wall", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addLeaningSlab(kit, NORTH, { outline: [[1, 1], [2, 1], [2, 4], [1, 4]], back: 0.02, front: 0.12, material: "glass" });
    const position = (kit.build().get("glass") as BufferGeometry).getAttribute("position");
    expect(position.count).toBe(36);
    const outs = Array.from({ length: position.count }, (_, index) => position.getZ(index) - 0.2 * (position.getY(index) - 1));
    expect(Math.min(...outs)).toBeCloseTo(-0.12 * Math.hypot(1, 0.2));
    expect(Math.max(...outs)).toBeCloseTo(-0.02 * Math.hypot(1, 0.2));
  });
  it("shows the same face of a slab whichever way its corners are listed", () => {
    const outline = [[1, 1], [2, 1], [2, 4], [1, 4]] as const;
    const frontOf = (corners: typeof outline): readonly number[] => {
      const kit = createMeshKit<FacadeMaterial>();
      addLeaningSlab(kit, NORTH, { outline: corners, back: 0.02, front: 0.12, material: "glass" });
      const [spots, normals] = ["position", "normal"].map((name) => (kit.build().get("glass") as BufferGeometry).getAttribute(name));
      return Array.from({ length: spots?.count ?? 0 }, (_, index) => index).filter((index) => (normals?.getZ(index) ?? 0) < -0.9).map((index) => (spots?.getZ(index) ?? 0) - 0.2 * ((spots?.getY(index) ?? 0) - 1));
    };
    const [left, right, high, low] = outline;
    for (const corners of [outline, [right, left, low, high]] as (typeof outline)[]) expect(Math.max(...frontOf(corners))).toBeCloseTo(-0.12 * Math.hypot(1, 0.2));
  });
  it("refuses a triangle that reaches over the end of the wall", () => {
    expect(() => plankZones({ ...NORTH, peaks: [0.5] })).toThrow("reaches over the end");
  });
});
