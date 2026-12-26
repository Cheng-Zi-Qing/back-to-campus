import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addBayFace, topEdge } from "./foldedBays";
import type { BayFace } from "./foldedBays";
import { createMeshKit } from "./meshKit";

const LOOK = { wall: "salmonBrick", glass: "smokeGlass", metal: "bronze", under: "concrete" } as const;
const WINDOWS = { strip: 0.56, tall: 2.5, transom: 0.6, reveal: 0.12 } as const;
const bay = { center: 4, halfFlat: 1.5, reach: 1, bottom: 3, top: 10, heads: [9, 5.6], fill: { front: "strip", low: "tall", high: "tall" } } as const;
const south: BayFace = { side: "south", at: 20, from: 0, to: 12, foot: 0, top: 10, bays: [bay], windows: [{ center: 4, width: 2, head: 2.8, high: 2 }] };
const build = (face: BayFace): ReadonlyMap<FacadeMaterial, BufferGeometry> => {
  const kit = createMeshKit<FacadeMaterial>();
  addBayFace(kit, face, { ...LOOK, windows: WINDOWS });
  return kit.build();
};
const boxOf = (parts: ReadonlyMap<FacadeMaterial, BufferGeometry>, material: FacadeMaterial): Box3 =>
  new Box3().setFromBufferAttribute(requirePresent(parts.get(material), material).getAttribute("position") as never);

describe("a wall with bays that fold out at 45 degrees", () => {
  it("steps out by its reach and goes back over the same length", () => {
    expect(topEdge(south)).toEqual([{ x: 12, z: 20 }, { x: 6.5, z: 20 }, { x: 5.5, z: 21 }, { x: 2.5, z: 21 }, { x: 1.5, z: 20 }, { x: 0, z: 20 }]);
  });

  it("runs clockwise on every side, so that four faces close one roof", () => {
    const plain = { from: 0, to: 12, foot: 0, top: 10, bays: [], windows: [] } as const;
    expect(topEdge({ ...plain, side: "north", at: 0 })).toEqual([{ x: 0, z: 0 }, { x: 12, z: 0 }]);
    expect(topEdge({ ...plain, side: "east", at: 12 })).toEqual([{ x: 12, z: 0 }, { x: 12, z: 12 }]);
    expect(topEdge({ ...plain, side: "west", at: 0 })).toEqual([{ x: 0, z: 12 }, { x: 0, z: 0 }]);
  });

  it("lets a pointed bay end in one tip", () => {
    expect(topEdge({ ...south, bays: [{ ...bay, halfFlat: 0 }] })).toHaveLength(5);
  });

  it("leaves a bay that stays below the roof out of the roof edge", () => {
    expect(topEdge({ ...south, bays: [{ ...bay, top: 8 }] })).toHaveLength(2);
  });

  it("meets its neighbor in one notch in front of the wall", () => {
    const edge = topEdge({ ...south, bays: [{ ...bay, center: 3 }, { ...bay, center: 7.6 }] });
    expect(edge).toHaveLength(9);
    expect(edge[4]?.x).toBeCloseTo(5.3);
    expect(edge[4]?.z).toBeCloseTo(20.2);
  });

  it("closes a bay that hangs in the air from below and leaves the wall under it", () => {
    const parts = build(south);
    expect(boxOf(parts, "concrete").max.y).toBeCloseTo(3);
    expect(boxOf(parts, "salmonBrick").min.y).toBeCloseTo(0);
    expect(boxOf(parts, "salmonBrick").max.z).toBeCloseTo(21);
  });

  it("puts tall glass on the slanting sides and a strip on the front", () => {
    const glass = requirePresent(build({ ...south, windows: [] }).get("smokeGlass"), "glass").getAttribute("position");
    const spots = Array.from({ length: glass.count }, (_, index) => ({ x: glass.getX(index), y: glass.getY(index), z: glass.getZ(index) }));
    expect(Math.min(...spots.filter(({ z }) => z < 20.7).map(({ y }) => y))).toBeCloseTo(3.1);
    expect(Math.min(...spots.filter(({ x, z }) => z > 20.8 && Math.abs(Math.abs(x - 4) - 1.47) < 0.005).map(({ y }) => y))).toBeCloseTo(5.04);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of build(south).values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
