import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import { addBandedWall, courseSpans } from "./bandedWall";
import type { BandedWall } from "./bandedWall";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const SOUTH = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const PLAIN: BandedWall = { foot: 0, bands: [{ top: 4, material: "umberBrick" }, { top: 12, material: "salmonBrick" }], windows: [], frameMaterial: "paleMetal" };
const TALL = { opening: { x: 5, bottom: 1, width: 2, height: 6 }, columns: 2, levels: [4] } as const;

const partsOf = (wall: BandedWall): ReadonlyMap<FacadeMaterial, BufferGeometry> => {
  const kit = createMeshKit<FacadeMaterial>();
  addBandedWall(kit, SOUTH, wall);
  return kit.build();
};
const boxOf = (parts: ReadonlyMap<FacadeMaterial, BufferGeometry>, material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(requirePresent(parts.get(material), material).getAttribute("position") as never);
const trianglesOf = (geometry: BufferGeometry): readonly Box3[] => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count / 3 }, (_, triangle) => new Box3().setFromArray(Array.from(position.array.slice(triangle * 9, triangle * 9 + 9))));
};

describe("a wall in bands of brick", () => {
  it("lays each band from the top of the one below", () => {
    const parts = partsOf(PLAIN);
    expect([boxOf(parts, "umberBrick").min.y, boxOf(parts, "umberBrick").max.y]).toEqual([0, 4]);
    expect([boxOf(parts, "salmonBrick").min.y, boxOf(parts, "salmonBrick").max.y]).toEqual([4, 12]);
  });

  it("leaves no brick shelf where a tall window passes from one band to the next", () => {
    const parts = partsOf({ ...PLAIN, windows: [TALL] });
    for (const material of ["umberBrick", "salmonBrick"] as const) {
      const inTheWindow = trianglesOf(requirePresent(parts.get(material), material)).filter(({ min, max }) => min.x < 4.9 + 1 && max.x > 4.1 && min.y > 1.1 && max.y < 6.9);
      expect(inTheWindow.filter(({ min, max }) => max.x - min.x > 0.1)).toEqual([]);
    }
  });

  it("puts no brick at the corner that a window turns around", () => {
    const parts = partsOf({ ...PLAIN, windows: [{ opening: { x: 1, bottom: 5, width: 2, height: 2 }, columns: 2 }] });
    const atCorner = trianglesOf(requirePresent(parts.get("salmonBrick"), "brick")).filter(({ min, max }) => max.x < 0.01 && min.y >= 5 && max.y <= 7);
    expect(atCorner).toEqual([]);
  });

  it("stops the lines in the brick at every window they meet", () => {
    expect(courseSpans(10, 3, [TALL.opening])).toEqual([[0, 4], [6, 10]]);
    expect(courseSpans(10, 7.05, [TALL.opening])).toEqual([[0, 10]]);
  });
});
