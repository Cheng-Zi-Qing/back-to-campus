import { DoubleSide, Mesh, Raycaster, Texture, Vector3 } from "three";
import type { Group, Material, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { bodyCoat, createRedTail, TAIL_DROPS, TAIL_ROOT } from "./redTail";

const GLIDING = { wings: { shoulder: 0.12, elbow: -0.05, wrist: -0.04, sweep: 0.3, tuck: 0 }, pitch: 0, bank: 0, press: 0, hanging: 0, bob: 0 } as const;
const FAR = 2;
const EVERY = 31;
const isMesh = (part: Object3D): part is Mesh => part instanceof Mesh;

function posedBird(tuck = 0): Readonly<{ group: Group; feet: readonly Object3D[]; others: readonly Mesh[] }> {
  const { group, take } = createRedTail(new Texture());
  take({ ...GLIDING, wings: { ...GLIDING.wings, tuck } });
  group.updateMatrixWorld(true);
  group.traverse((part) => { if (isMesh(part)) (part.material as Material).side = DoubleSide; });
  const feet = group.children.filter(({ name }) => name === "foot");
  const others: Mesh[] = [];
  group.traverse((part) => { if (isMesh(part) && part.parent?.name !== "foot") others.push(part); });
  return { group, feet, others };
}

function cornersOf(part: Object3D): readonly Vector3[] {
  const corners: Vector3[] = [];
  part.traverse((one) => {
    if (!isMesh(one)) return;
    const place = one.geometry.getAttribute("position");
    for (let index = 0; index < place.count; index += EVERY) corners.push(new Vector3().fromBufferAttribute(place, index).applyMatrix4(one.matrixWorld));
  });
  return corners;
}

describe("the hawk hovering, its tail down", () => {
  it("lets no pale feather of the belly come through the tail", () => {
    const tailAt = (z: number): number => TAIL_ROOT.y - Math.max(0, z - TAIL_ROOT.z) * Math.tan(TAIL_DROPS);
    const pale = bodyCoat().filter(({ over }) => over === "breast" || over === "streak");
    const through = pale.map(({ root, along, long }) => root.clone().addScaledVector(along, long)).filter(({ y, z }) => z > TAIL_ROOT.z && y > tailAt(z) - 0.004);
    expect(pale.length).toBeGreaterThan(200);
    expect(through).toEqual([]);
  });
});

describe("the back of the hawk", () => {
  it("runs into the tail in one width, without a thin spike over it", () => {
    const { group, others } = posedBird();
    const trunk = others.filter(({ parent }) => parent === group).flatMap(cornersOf);
    const halfWidthAt = (z: number): number => Math.max(...trunk.filter((corner) => Math.abs(corner.z - z) < 0.012).map(({ x }) => Math.abs(x)));
    for (const z of [0.18, 0.22, 0.26, 0.3, 0.34]) expect(halfWidthAt(z)).toBeGreaterThan(0.078);
  });
});

describe("the hawk folding its wings", () => {
  it.each([0, 0.25, 0.5, 0.75, 1])("shows no gap between upper arm and forearm when folded by %s", (tuck) => {
    const { others } = posedBird(tuck);
    const elbow = others.find(({ parent }) => parent?.name === "forearm")?.parent?.getWorldPosition(new Vector3()) ?? new Vector3();
    const isOpenAt = (behind: number): boolean => new Raycaster(new Vector3(elbow.x, 1, elbow.z + behind), new Vector3(0, -1, 0), 0, FAR).intersectObjects([...others], false).length === 0;
    expect([0.05, 0.1, 0.15, 0.2, 0.25, 0.3].filter(isOpenAt)).toEqual([]);
  });
});

describe("the hawk in a glide", () => {
  const { feet, others } = posedBird();

  it("keeps its feet under body and tail, so that none is seen from above", () => {
    expect(feet).toHaveLength(2);
    const isCovered = (corner: Vector3): boolean => new Raycaster(corner, new Vector3(0, 1, 0), 0.002, FAR).intersectObjects([...others], false).length > 0;
    const corners = feet.flatMap(cornersOf);
    expect(corners.filter((corner) => !isCovered(corner)).length / corners.length).toBe(0);
  });

  it("lays its feet along the belly, close enough not to dangle", () => {
    const lowest = Math.min(...feet.flatMap(cornersOf).map(({ y }) => y));
    const belly = Math.min(...others.flatMap(cornersOf).map(({ y }) => y));
    expect(lowest).toBeGreaterThan(belly - 0.01);
  });
});
