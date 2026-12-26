import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { addDiagonalBays, cornerKind } from "./diagonalBays";
import type { BayEdge } from "./diagonalBays";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const OUTLINE = [[0, 0], [24, 0], [24, 24], [18, 24], [12, 30], [6, 24], [0, 24]].map(([x = 0, z = 0]) => ({ x, z }));
const EDGE: BayEdge = { foot: -2, levels: [0, 3.6, 7.2], isGrounded: true };

function hitFrom(edges: readonly (BayEdge | null)[], from: readonly [number, number, number], way: readonly [number, number, number]): Readonly<{ material: string; distance: number }> | null {
  const kit = createMeshKit<FacadeMaterial>();
  addDiagonalBays(kit, { outline: OUTLINE, edges, look: { wall: "brick", frame: "precast", glass: "curtainGlass", sash: "steel" } });
  const solids = [...kit.build()].map(([name, geometry]) => Object.assign(new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })), { name }));
  const [hit] = new Raycaster(new Vector3(...from), new Vector3(...way).normalize()).intersectObjects(solids);
  return hit === undefined ? null : { material: hit.object.name, distance: hit.distance };
}
const everywhere = (edge: BayEdge): BayEdge[] => OUTLINE.map(() => edge);

describe("walls with points that stand out at 45 degrees", () => {
  it("knows the tip of a point, the slots beside it and the plain corners", () => {
    expect(OUTLINE.map((_, index) => cornerKind(OUTLINE, index))).toEqual(["plain", "plain", "plain", "slot", "tip", "slot", "plain"]);
  });

  it("fills the middle of a slanted side with brick and leaves deep windows at both ends", () => {
    const ahead = (along: number): string | undefined => hitFrom(everywhere(EDGE), [18 - along + 10, 1.5, 24 + along + 10], [-1, 0, -1])?.material;
    expect(ahead(3)).toBe("brick");
    expect(ahead(1.6)).toBe("curtainGlass");
    expect(ahead(5.1)).toBe("curtainGlass");
  });

  it("has a round column at the tip and beams between the storeys", () => {
    expect(hitFrom(everywhere(EDGE), [12, 1.5, 40], [0, 0, -1])).toMatchObject({ material: "precast" });
    expect(hitFrom(everywhere(EDGE), [21, 3.4, 40], [0, 0, -1])).toMatchObject({ material: "precast" });
    expect(hitFrom(everywhere(EDGE), [21, 1.5, 40], [0, 0, -1])).toMatchObject({ material: "brick", distance: 16 });
  });

  it("puts a strip window only in the storey that is named", () => {
    const edges = everywhere({ ...EDGE, strips: [0] });
    expect(hitFrom(edges, [20.3, 2.5, 40], [0, 0, -1])?.material).toBe("curtainGlass");
    expect(hitFrom(edges, [20.3, 6.1, 40], [0, 0, -1])?.material).toBe("brick");
  });

  it("sets the glass of an entrance storey behind the wall and keeps brick above", () => {
    const edges = OUTLINE.map((_, index) => (index === 1 ? { ...EDGE, glazed: 0 } : EDGE));
    const below = hitFrom(edges, [40, 2.6, 8], [-1, 0, 0]);
    expect(below?.material === "brick").toBe(false);
    expect(below?.distance).toBeGreaterThan(17);
    expect(hitFrom(edges, [40, 5, 8], [-1, 0, 0])?.material).toBe("brick");
  });

  it("builds nothing along a side that is left out", () => {
    const edges = OUTLINE.map((_, index) => (index === 1 ? null : EDGE));
    expect(hitFrom(edges, [40, 1.5, 12], [-1, 0, 0])?.distance).toBeGreaterThan(30);
  });
});
