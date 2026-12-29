import { Box3, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { isInsideRing } from "../world/rings";
import { addChainFence, fenceWalls } from "./chainFence";
import { addBasketballHoop, addCourtNet, hoopPole, netEnds } from "./courtGear";
import type { FacadeMaterial } from "./facade";
import { createGoalPost, GOAL_POST } from "./goalPost";
import { createMeshKit } from "./meshKit";

const PLACE = { x: 0, z: 0, turn: 0 } as const;
const LONG = 28;

const boxOf = (parts: ReadonlyMap<FacadeMaterial, BufferGeometry>, material: FacadeMaterial): Box3 => {
  const geometry = parts.get(material);
  if (geometry === undefined) throw new Error(`nothing is made of ${material}`);
  geometry.computeBoundingBox();
  return geometry.boundingBox ?? new Box3();
};

describe("basketball hoop", () => {
  const built = (end: -1 | 1) => {
    const kit = createMeshKit<FacadeMaterial>();
    addBasketballHoop(kit, { place: PLACE, long: LONG, end, floor: 2 });
    return kit.build();
  };

  it.each([-1, 1] as const)("has its rim ten feet above the floor and inside the court at end %i", (end) => {
    const rim = boxOf(built(end), "redDoor");
    expect(rim.getCenter(new Vector3()).y).toBeCloseTo(2 + 3.048, 1);
    expect(end * rim.getCenter(new Vector3()).x).toBeLessThan(LONG / 2 - 1.2);
    expect(end * rim.getCenter(new Vector3()).x).toBeGreaterThan(LONG / 2 - 1.9);
  });

  it("stands behind the end line", () => {
    expect(hoopPole({ place: PLACE, long: LONG, end: 1 })[0]).toBeGreaterThan(LONG / 2);
    expect(boxOf(built(1), "steel").min.y).toBeLessThan(2);
  });
});

describe("court net", () => {
  it("follows the floor and hangs lower in the middle", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const floorAt = (_: number, z: number): number => 0.02 * z;
    addCourtNet(kit, { place: PLACE, floorAt });
    const position = kit.build().get("chainLink")?.getAttribute("position");
    if (position === undefined) throw new Error("the net is missing");
    const tops = (isMiddle: boolean) => Array.from({ length: position.count }, (_, corner) => corner)
      .filter((corner) => Math.abs(position.getZ(corner)) < 0.1 === isMiddle)
      .map((corner) => position.getY(corner) - floorAt(0, position.getZ(corner)));
    expect(Math.max(...tops(true))).toBeCloseTo(0.8636, 2);
    expect(Math.max(...tops(false))).toBeCloseTo(0.9144, 2);
    expect(netEnds(PLACE)[0][0]).toBeCloseTo(0);
  });
});

describe("chain fence", () => {
  const path = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 1, z: 0 }, { x: 10, y: 1, z: 5 }] as const;

  it("follows its path up to its height", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addChainFence(kit, { path, high: 2, frame: "bronze" });
    const mesh = boxOf(kit.build(), "chainLink");
    expect([mesh.max.x, mesh.max.y, mesh.max.z]).toEqual([10, 3, 5]);
  });

  it("stops a walker along every stretch and not beside it", () => {
    const walls = fenceWalls(path);
    expect(walls).toHaveLength(2);
    const isStopped = (x: number, z: number): boolean => walls.some((ring) => isInsideRing(ring, x, z));
    expect(isStopped(5, 0)).toBe(true);
    expect(isStopped(10, 3)).toBe(true);
    expect(isStopped(5, 0.5)).toBe(false);
  });
});

it("a goal post has its bar and uprights at the official height and its foot behind them", () => {
  const box = new Box3().setFromObject(createGoalPost({ x: 0, y: 0, z: 0, turn: 0 }));
  expect(box.min.y).toBeCloseTo(0);
  expect(box.max.y).toBeCloseTo(GOAL_POST.top);
  expect(box.max.x - box.min.x).toBeCloseTo(GOAL_POST.wide + GOAL_POST.thick);
  expect(box.max.z).toBeGreaterThan(GOAL_POST.back);
});
