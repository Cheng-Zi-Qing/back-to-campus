import { Box3, Matrix4, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { addBalustradeRun, addPedestal, BALUSTRADE, balusterSpots, RAIL_STEPS } from "./balustrade";

const collect = (): { add: (geometry: BufferGeometry, placement: Matrix4) => void; box: Box3 } => {
  const box = new Box3();
  return { box, add: (geometry, placement) => void box.union(new Box3().setFromBufferAttribute(geometry.clone().applyMatrix4(placement).getAttribute("position") as never)) };
};
const length = (points: readonly { x: number; z: number }[]): number => points.slice(1).reduce((sum, { x, z }, index) => sum + Math.hypot(x - (points[index]?.x ?? x), z - (points[index]?.z ?? z)), 0);

describe("balustrade", () => {
  it("spaces balusters evenly along a bent line and keeps them clear of the pedestals", () => {
    const path = [{ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 2, y: 0, z: 2 }];
    const spots = balusterSpots(path);
    const along = spots.map(({ x, z }) => (z === 0 ? x : 2 + z));
    const gaps = along.slice(1).map((value, index) => value - (along[index] ?? 0));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1e-6);
    expect(along[0]).toBeGreaterThan(BALUSTRADE.pedestalWidth / 2);
    expect(along.at(-1)).toBeLessThan(length(path) - BALUSTRADE.pedestalWidth / 2);
  });

  it("lets the first and the last baluster stand half inside the pedestals when they are engaged", () => {
    const spots = balusterSpots([{ x: 0, y: 0, z: 0 }, { x: 3.37, y: 0, z: 0 }], { isEngaged: true });
    expect(spots).toHaveLength(8);
    expect(spots[0]?.x).toBeCloseTo(BALUSTRADE.pedestalWidth / 2);
    expect(spots.at(-1)?.x).toBeCloseTo(3.37 - BALUSTRADE.pedestalWidth / 2);
  });

  it("follows a slope", () => {
    for (const { x, y } of balusterSpots([{ x: 0, y: 0, z: 0 }, { x: 4, y: -2, z: 0 }])) expect(y).toBeCloseTo(-x / 2);
  });

  it("puts no baluster in a gap that is too short for one", () => {
    expect(balusterSpots([{ x: 0, y: 0, z: 0 }, { x: 0.8, y: 0, z: 0 }])).toEqual([]);
  });

  it("turns a pedestal with the wall it stands on", () => {
    const { add, box } = collect();
    addPedestal(add, { x: 0, y: 0, z: 0 }, Math.PI / 2);
    const size = box.getSize(new Vector3());
    expect(size.z).toBeGreaterThan(size.x);
  });

  it("marks balusters and pedestals as single stones and leaves the rails jointed", () => {
    const cuts: (string | undefined)[] = [];
    addBalustradeRun((_, __, cut) => void cuts.push(cut), { from: { x: 0, y: 0, z: 0 }, to: { x: 4, y: 0, z: 0 }, pedestals: "none" });
    const jointed = cuts.filter((cut) => cut === undefined).length;
    expect(jointed).toBe(1 + RAIL_STEPS.length);
    expect(cuts.length - jointed).toBe(3 * balusterSpots([{ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }]).length);
    const pedestal: (string | undefined)[] = [];
    addPedestal((_, __, cut) => void pedestal.push(cut), { x: 0, y: 0, z: 0 }, 0);
    expect(new Set(pedestal)).toEqual(new Set(["whole"]));
  });

  it("reaches the height measured from the survey", () => {
    const { add, box } = collect();
    addBalustradeRun(add, { from: { x: 0, y: 0, z: 0 }, to: { x: 4, y: 0, z: 0 }, pedestals: "both" });
    expect(box.max.y).toBeGreaterThan(0.95);
    expect(box.max.y).toBeLessThan(1.1);
  });
});
