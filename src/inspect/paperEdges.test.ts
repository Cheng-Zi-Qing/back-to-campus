import { BoxGeometry } from "three";
import { describe, expect, it } from "vitest";
import { quadsGeometry } from "../architecture/parts";
import { paperEdges } from "./paperEdges";

const level = (x: number, y: number, z: number): readonly [number, number, number] => [x, y, z];
const plate = (y: number, [left, right] = [0, 10], [near, far] = [0, 4]) => ({ material: "concrete", geometry: quadsGeometry([[level(left, y, near), level(right, y, near), level(right, y, far), level(left, y, far)]]) });
const upright = (z: number, bottom: number, top: number, [left, right] = [0, 10]) => ({ material: "precast", geometry: quadsGeometry([[level(left, bottom, z), level(right, bottom, z), level(right, top, z), level(left, top, z)]]) });
const flatGround = (): number => 0;

describe("paperEdges", () => {
  it("reports a single sheet that hangs in the air, with the length of its open edge", () => {
    const [fault] = paperEdges([plate(6)], flatGround);
    expect(fault?.material).toBe("concrete");
    expect(fault?.open).toBeCloseTo(28, 0);
    expect(fault?.y).toBeCloseTo(6);
  });

  it("accepts a solid slab", () => {
    const geometry = new BoxGeometry(10, 0.3, 4).translate(5, 6, 2);
    expect(paperEdges([{ material: "concrete", geometry }], flatGround)).toEqual([]);
  });

  it("counts only the sides that no wall closes", () => {
    const [fault] = paperEdges([plate(6), upright(0, 0, 6), upright(4, 5, 7)], flatGround);
    expect(fault?.open).toBeCloseTo(8, 0);
  });

  it("reports the edge that stops half a meter short of its wall", () => {
    const [fault] = paperEdges([plate(6, [0, 10], [0.5, 4]), upright(0, 0, 9), upright(4, 0, 6), { material: "precast", geometry: new BoxGeometry(0.2, 9, 6).translate(0, 4.5, 2) }, { material: "precast", geometry: new BoxGeometry(0.2, 9, 6).translate(10, 4.5, 2) }], flatGround);
    expect(fault?.open).toBeCloseTo(9.2, 0);
    expect(fault?.z).toBeCloseTo(0.5);
  });

  it("lets a sheet lie on the ground", () => {
    expect(paperEdges([plate(0.1)], flatGround)).toEqual([]);
  });

  it("does not mind glass or small trim", () => {
    expect(paperEdges([{ ...plate(6), material: "clearGlass" }, plate(6, [20, 20.4], [0, 0.5])], flatGround)).toEqual([]);
  });

  it("takes two sheets that meet as one floor", () => {
    const [first, second] = paperEdges([plate(6, [0, 5]), plate(6, [5, 10])], flatGround);
    expect((first?.open ?? 0) + (second?.open ?? 0)).toBeCloseTo(28, 0);
  });
});
