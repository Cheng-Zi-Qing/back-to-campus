import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { createMeshKit } from "./meshKit";
import type { FacadeMaterial } from "./facade";
import { addShiftedLevels, bentPath, courtFrame, filledRing, levelRing, openEdges, placeOnWall, straightWalls } from "./shiftedLevels";
import type { Run } from "./shiftedLevels";

const spot = (x: number, z: number) => ({ x, z });
const NOTCHED: readonly Run[] = [
  { wall: "steel", points: [spot(0, 0), spot(20, 0)] },
  { wall: "steel", points: [spot(20, 10)] },
  { wall: "channelGlass", points: [spot(14, 10), spot(14, 4), spot(6, 4), spot(6, 10)], bend: 1.5 },
  { wall: "steel", points: [spot(6, 10), spot(0, 10)] },
];
const PLAIN: readonly Run[] = [{ wall: "steel", points: [spot(0, 0), spot(20, 0), spot(20, 10), spot(0, 10)] }];

describe("levels that slide past each other", () => {
  it("bends only the inner corners of a court", () => {
    const path = bentPath([spot(14, 10), spot(14, 4), spot(6, 4), spot(6, 10)], 1.5);
    expect(path[0]).toEqual(spot(14, 10));
    expect(path.at(-1)).toEqual(spot(6, 10));
    expect(path.every(({ x, z }) => x <= 14 && x >= 6 && z >= 4)).toBe(true);
    expect(path).not.toContainEqual(spot(14, 4));
  });

  it("knows the outline with and without its courts", () => {
    expect(levelRing(NOTCHED).length).toBeGreaterThan(filledRing(NOTCHED, "channelGlass").length);
  });

  it("puts a window on the wall it stands in front of, or nowhere if it does not fit", () => {
    const walls = straightWalls(PLAIN, "channelGlass");
    expect(placeOnWall(walls, { at: spot(5, -0.5), width: 2 })).toMatchObject({ index: 0, x: 15 });
    expect(placeOnWall(walls, { at: spot(30, 30), width: 2 })).toBeUndefined();
  });

  it("joins the open stretch of an edge into one guard", () => {
    const [stretch, ...others] = openEdges({ from: spot(20, 10), to: spot(0, 10) }, ({ x }) => x > 6 && x < 14);
    expect(others).toHaveLength(0);
    expect(stretch?.[0]).toBeCloseTo(6);
    expect(stretch?.[1]).toBeCloseTo(14);
  });

  it("guards the terrace that a court leaves on the level below and nothing else", () => {
    const build = (above: readonly Run[]) => {
      const kit = createMeshKit<FacadeMaterial>();
      addShiftedLevels(kit, { levels: [{ bottom: 0, top: 4, runs: PLAIN }, { bottom: 4, top: 8, runs: above }], windows: [], court: "channelGlass", veil: "blind", soffit: "paleMetal", parapet: 0.5 });
      return kit.build();
    };
    const guard = build(NOTCHED).get("frostedGlass");
    guard?.computeBoundingBox();
    expect(guard?.boundingBox?.min.x).toBeCloseTo(6);
    expect(guard?.boundingBox?.max.x).toBeCloseTo(14);
    expect(guard?.boundingBox?.min.y).toBeCloseTo(4);
    expect(build(PLAIN).has("frostedGlass")).toBe(false);
  });

  describe("with the floor of a terrace above the soffits of the level that slides over it", () => {
    const floored = (isYard: boolean) => {
      const kit = createMeshKit<FacadeMaterial>();
      const everywhere = [spot(-1, -1), spot(21, -1), spot(21, 11), spot(-1, 11)];
      addShiftedLevels(kit, { levels: [{ bottom: 0, top: 4, floors: [{ within: everywhere, height: 4.6, ...(isYard ? { isYard } : {}) }], runs: PLAIN }, { bottom: 4, top: 8, runs: NOTCHED }], windows: [], court: "channelGlass", veil: "blind", soffit: "paleMetal", parapet: 0.5 });
      return kit.build();
    };
    const boxOf = (parts: ReturnType<typeof floored>, material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(parts.get(material)?.getAttribute("position") as never);

    it("stands the guard on that floor", () => {
      expect(boxOf(floored(false), "frostedGlass").min.y).toBeCloseTo(4.6);
      expect(boxOf(floored(false), "frostedGlass").min.x).toBeCloseTo(6);
    });

    it("closes the edge between the two heights only where the terrace is open", () => {
      const steel = floored(false).get("steel")?.getAttribute("position");
      const raised = Array.from({ length: steel?.count ?? 0 }, (_, index) => ({ x: steel?.getX(index) ?? 0, y: steel?.getY(index) ?? 0, z: steel?.getZ(index) ?? 0 })).filter(({ y, z }) => Math.abs(y - 4.6) < 0.001 && z > 9.999);
      expect(Math.min(...raised.map(({ x }) => x))).toBeCloseTo(6);
      expect(Math.max(...raised.map(({ x }) => x))).toBeCloseTo(14);
    });

    it("leaves out the guard where the floor runs on into a yard", () => {
      expect(floored(true).has("frostedGlass")).toBe(false);
    });
  });

  it("guards a ledge beside the court when the plan names it", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const setBack: readonly Run[] = [{ wall: "steel", points: [spot(0, 0), spot(20, 0), spot(20, 8), spot(0, 8)] }];
    addShiftedLevels(kit, { levels: [{ bottom: 0, top: 4, ledges: [[spot(2, 7), spot(6, 7), spot(6, 11), spot(2, 11)]], runs: PLAIN }, { bottom: 4, top: 8, runs: setBack }], windows: [], court: "channelGlass", veil: "blind", soffit: "paleMetal", parapet: 0.5 });
    const guard = new Box3().setFromBufferAttribute(kit.build().get("frostedGlass")?.getAttribute("position") as never);
    expect([guard.min.x, guard.max.x].map(Math.round)).toEqual([2, 6]);
  });

  it("turns a door in a court towards the open air, on the wall nearest to it", () => {
    const { matrix, width } = courtFrame(NOTCHED, { court: "channelGlass", at: spot(10, 4.3), width: 2 });
    const facing = matrix.elements.slice(8, 11);
    expect(width).toBe(2);
    expect(facing[2]).toBeCloseTo(1);
    expect(matrix.elements[14]).toBeCloseTo(4);
    expect(Math.abs((matrix.elements[12] ?? 0) - 10)).toBeCloseTo(1);
  });
});
