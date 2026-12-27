import { DoubleSide, Mesh, Raycaster, Texture, Vector3 } from "three";
import type { Group, Material, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { bodyCoat, createRedTail, TAIL_DROPS, TAIL_ROOT } from "./redTail";

const GLIDING = { wings: { shoulder: 0.12, elbow: -0.05, wrist: -0.04, sweep: 0.3, tuck: 0 }, pitch: 0, bank: 0, press: 0, hanging: 0, bob: 0 } as const;
const FAR = 2;
const EVERY = 31;
const isMesh = (part: Object3D): part is Mesh => part instanceof Mesh;

function posedBird(): Readonly<{ group: Group; feet: readonly Object3D[]; others: readonly Mesh[] }> {
  const { group, take } = createRedTail(new Texture());
  take(GLIDING);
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
