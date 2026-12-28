import { PlaneGeometry } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { openRoofs, spotsAlong } from "./openRoofs";

const flat = (height: number, facing: "up" | "down"): BufferGeometry => new PlaneGeometry(20, 20).rotateX(facing === "up" ? -Math.PI / 2 : Math.PI / 2).translate(0, height, 0);
const roof = { material: "roof", geometry: flat(5, "up"), isOneSided: true };
const spots = [{ x: 0, y: 0, z: 0 }];

describe("roofs one can see through from inside", () => {
  it("reports a roof that is drawn from above only", () => {
    const [fault, ...others] = openRoofs([roof], spots);
    expect(fault).toMatchObject({ material: "roof", from: spots[0] });
    expect(fault?.y).toBeCloseTo(5, 5);
    expect(others).toEqual([]);
  });

  it("is content with a ceiling under it", () => {
    expect(openRoofs([roof, { material: "cypress", geometry: flat(4, "down"), isOneSided: true }], spots)).toEqual([]);
  });

  it("is content with a second face right behind it", () => {
    expect(openRoofs([roof, { material: "roof", geometry: flat(5, "down"), isOneSided: true }], spots)).toEqual([]);
  });

  it("is content with a material that shows both faces", () => {
    expect(openRoofs([{ ...roof, isOneSided: false }], spots)).toEqual([]);
  });

  it("says nothing about the open sky", () => {
    expect(openRoofs([roof], [{ x: 200, y: 0, z: 0 }])).toEqual([]);
  });

  it("looks up at least every two meters along a way, from the eyes", () => {
    const along = spotsAlong([{ x: 0, y: 1, z: 0 }, { x: 5, y: 1, z: 0 }]);
    expect(along.map(({ x }) => x)).toEqual([0, expect.closeTo(5 / 3, 5), expect.closeTo(10 / 3, 5), 5]);
    expect(along[0]?.y).toBeCloseTo(2.6, 5);
  });
});
