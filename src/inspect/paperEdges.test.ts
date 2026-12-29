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

  it("lets the cloth of an awning be one sheet, as it really is", () => {
    expect(paperEdges([{ ...plate(6), material: "awning" }], flatGround)).toEqual([]);
  });

  it("does not mind glass or small trim", () => {
    expect(paperEdges([{ ...plate(6), material: "clearGlass" }, plate(6, [20, 20.4], [0, 0.5])], flatGround)).toEqual([]);
  });

  it("takes two sheets that meet as one floor", () => {
    const [first, second] = paperEdges([plate(6, [0, 5]), plate(6, [5, 10])], flatGround);
    expect((first?.open ?? 0) + (second?.open ?? 0)).toBeCloseTo(28, 0);
  });

  it("leaves out an edge that nobody can see because walls and a roof close it in", () => {
    const shell = { material: "brick", geometry: new BoxGeometry(12, 8, 6).translate(5, 5, 2) };
    expect(paperEdges([plate(6), shell], flatGround)).toEqual([]);
  });

  it("still reports it behind clear glass", () => {
    const shell = { material: "clearGlass", geometry: new BoxGeometry(12, 8, 6).translate(5, 5, 2) };
    expect(paperEdges([plate(6), shell], flatGround)).toHaveLength(1);
  });

  it("reports an edge that can be seen from one side only", () => {
    const behind = [upright(-0.5, 0, 12, [-5, 15]), upright(4.5, 0, 12, [-5, 15])];
    const [fault] = paperEdges([plate(6), ...behind], flatGround);
    expect(fault?.open).toBeGreaterThan(14);
  });

  it("leaves out an edge deep inside a large hall that has no floor", () => {
    const hall = new BoxGeometry(80, 30, 80).translate(5, 5, 2);
    const shell = { material: "brick", geometry: hall };
    expect(paperEdges([plate(6), shell], flatGround)).toEqual([]);
  });

  it("does not look out through the ground", () => {
    const walls = [upright(-3, 0, 12, [-5, 15]), upright(9, 0, 12, [-5, 15])];
    const roof = { material: "roof", geometry: new BoxGeometry(60, 0.5, 60).translate(5, 12, 2) };
    const ends = [-6, 16].map((x) => ({ material: "brick", geometry: new BoxGeometry(0.3, 12, 40).translate(x, 6, 2) }));
    expect(paperEdges([plate(6), ...walls, roof, ...ends], flatGround)).toEqual([]);
  });

  it("takes an edge that meets the building next door as closed", () => {
    const nextDoor = [{ material: "concrete", geometry: new BoxGeometry(12, 8, 6).translate(5, 5, 2) }];
    const closing = [0, 10].map((x) => ({ material: "concrete", geometry: new BoxGeometry(0.02, 2, 6).translate(x, 6, 2) }));
    const alone = paperEdges([plate(6)], flatGround)[0]?.open ?? 0;
    expect(paperEdges([plate(6)], flatGround, { nextDoor: closing })[0]?.open).toBeLessThan(alone - 5);
    expect(paperEdges([plate(6)], flatGround, { nextDoor })).toHaveLength(1);
  });

  it("looks only at sheets near the given spots, and says the same of them", () => {
    const plates = [plate(6, [0, 5]), plate(6, [30, 35])];
    const all = paperEdges(plates, flatGround);
    expect(all).toHaveLength(2);
    expect(paperEdges(plates, flatGround, { close: { spots: [[32, 2]], reach: 4 } })).toEqual(all.filter(({ x }) => x > 20));
  });
});
