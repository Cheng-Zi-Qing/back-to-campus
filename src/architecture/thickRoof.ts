import { requirePresent } from "../invariant";
import { addPlane } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type ThickRoof = Readonly<{
  outline: readonly PlanPoint[];
  topAt: (spot: PlanPoint) => number;
  thick: number;
  material: FacadeMaterial;
  edge: FacadeMaterial;
  underside: FacadeMaterial;
}>;

const turnOf = (outline: readonly PlanPoint[]): number => outline.reduce((sum, { x, z }, index) => {
  const next = requirePresent(outline[(index + 1) % outline.length], "next slab corner");
  return sum + x * next.z - next.x * z;
}, 0);

export function addThickRoof(kit: Kit, { outline, topAt, thick, material, edge, underside }: ThickRoof): void {
  addPlane(kit, { outline, height: topAt, material, facing: "up" });
  addPlane(kit, { outline, height: (spot) => topAt(spot) - thick, material: underside, facing: "down" });
  const clockwise = turnOf(outline) > 0 ? outline : outline.toReversed();
  kit.add(edge, quadsGeometry(clockwise.map((from, index) => {
    const to = requirePresent(clockwise[(index + 1) % clockwise.length], "next slab corner");
    const [fromTop, toTop] = [topAt(from), topAt(to)];
    return [[to.x, toTop - thick, to.z], [from.x, fromTop - thick, from.z], [from.x, fromTop, from.z], [to.x, toTop, to.z]] as const;
  })));
}
