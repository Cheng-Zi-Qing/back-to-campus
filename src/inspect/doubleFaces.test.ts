import { BoxGeometry, PlaneGeometry } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { buriedFaces, doubleFaces } from "./doubleFaces";

const wallAt = (x: number, y: number, z: number, size: readonly [number, number, number] = [4, 3, 0.3]): BufferGeometry => new BoxGeometry(...size).translate(x, y, z);
const flat = (): number => 0;

describe("two faces in one place", () => {
  it("reports two materials that fight for the same wall, with its size", () => {
    const [fault] = doubleFaces([{ material: "agedStone", geometry: wallAt(900, 1.5, -700) }, { material: "limestonePanel", geometry: wallAt(902, 1.5, -700) }], flat);
    expect(fault?.materials).toEqual(["agedStone", "limestonePanel"]);
    expect(fault?.area).toBeGreaterThan(5);
    expect(fault?.x).toBeCloseTo(901, 0);
  });

  it("is quiet when one stands clearly in front of the other", () => {
    expect(doubleFaces([{ material: "agedStone", geometry: wallAt(0, 1.5, 0) }, { material: "limestonePanel", geometry: wallAt(0, 1.5, 0.05, [3.6, 2.8, 0.3]) }], flat)).toEqual([]);
  });

  it("leaves out pairs that the layers of the materials already settle", () => {
    expect(doubleFaces([{ material: "redBrick", geometry: wallAt(0, 1.5, 0) }, { material: "smoothStone", geometry: wallAt(1, 1.5, 0) }], flat)).toEqual([]);
  });

  it("reports a face whose small lead is used up when the layers are moved apart", () => {
    const wall = { material: "smoothStone", geometry: wallAt(0, 1.5, 0) };
    const metal = (lead: number) => ({ material: "roofMetal", geometry: wallAt(1, 1.5, -lead) });
    expect(doubleFaces([wall, metal(0.001)], flat)).toHaveLength(1);
    expect(doubleFaces([wall, metal(0)], flat)).toEqual([]);
    expect(doubleFaces([wall, metal(0.004)], flat)).toEqual([]);
  });

  it("does not mind the same material twice, or two walls back to back", () => {
    expect(doubleFaces([{ material: "agedStone", geometry: wallAt(0, 1.5, 0) }, { material: "agedStone", geometry: wallAt(1, 1.5, 0) }], flat)).toEqual([]);
    expect(doubleFaces([{ material: "agedStone", geometry: wallAt(0, 1.5, 0) }, { material: "limestonePanel", geometry: wallAt(0, 1.5, 0.3) }], flat)).toEqual([]);
  });

  it("does not mind what nobody sees: under the ground, or behind another wall", () => {
    const pair = (y: number) => [{ material: "agedStone", geometry: wallAt(0, y, 0) }, { material: "limestonePanel", geometry: wallAt(1, y, 0) }];
    expect(doubleFaces(pair(-4), flat)).toEqual([]);
    const cover = { material: "steel", geometry: wallAt(0.5, 1.5, 0, [8, 3.4, 0.8]) };
    expect(doubleFaces([...pair(1.5), cover], flat)).toEqual([]);
  });

  it("does not mind two walls that only meet along an edge", () => {
    const lower = { material: "agedStone", geometry: wallAt(0, 1, 0, [40, 2, 0.3]) };
    expect(doubleFaces([lower, { material: "limestonePanel", geometry: wallAt(0, 3, 0, [40, 2, 0.3]) }], flat)).toEqual([]);
    expect(doubleFaces([lower, { material: "limestonePanel", geometry: wallAt(40, 1, 0, [40, 2, 0.3]) }], flat)).toEqual([]);
  });

  it("does not mind the underside of a block that sits inside a building, but does mind an open canopy", () => {
    const blocks = [{ material: "agedStone", geometry: wallAt(0, 8, 0, [6, 2, 6]) }, { material: "limestonePanel", geometry: wallAt(0, 8.5, 0, [4, 3, 4]) }];
    expect(doubleFaces(blocks, flat, () => true)).toEqual([]);
    expect(doubleFaces(blocks, flat, () => false)).toHaveLength(1);
  });

  it("does not mind a sliver, such as the edge of a pane against its opening", () => {
    const strip = (material: string) => ({ material, geometry: wallAt(0.1, 10, 0, [0.04, 20, 0.3]) });
    expect(doubleFaces([strip("agedStone"), strip("limestonePanel")], flat)).toEqual([]);
  });

  it("finds it on slanting and on level faces too", () => {
    const slab = (): BufferGeometry => new PlaneGeometry(3, 3).rotateX(-Math.PI / 2 + 0.4).rotateY(0.7).translate(0, 5, 0);
    expect(doubleFaces([{ material: "darkRoof", geometry: slab() }, { material: "slateRoof", geometry: slab() }], flat).length).toBeGreaterThan(0);
  });
});

describe("a face in front that a wall behind it swallows from afar", () => {
  const wall = { material: "paleMetal", geometry: wallAt(0, 1.5, 0) };

  it("reports a pane a few centimeters in front of a wall that is drawn nearer than glass", () => {
    const [fault] = buriedFaces([wall, { material: "curtainGlass", geometry: wallAt(0, 1.5, 0.08, [3, 2, 0.3]) }], flat);
    expect(fault?.materials).toEqual(["curtainGlass", "paleMetal"]);
    expect(fault?.area).toBeGreaterThan(3);
  });

  it("is quiet when the pane stands far enough out, or the wall behind it is drawn farther away", () => {
    expect(buriedFaces([wall, { material: "curtainGlass", geometry: wallAt(0, 1.5, 0.5, [3, 2, 0.3]) }], flat)).toEqual([]);
    expect(buriedFaces([wall, { material: "steel", geometry: wallAt(0, 1.5, 0.08, [3, 2, 0.3]) }], flat)).toEqual([]);
  });

  it("does not mind a pane that another wall hides anyway", () => {
    const cover = { material: "steel", geometry: wallAt(0, 1.5, 0.3, [8, 6, 0.3]) };
    expect(buriedFaces([wall, cover, { material: "curtainGlass", geometry: wallAt(0, 1.5, 0.08, [3, 2, 0.3]) }], flat)).toEqual([]);
  });
});
