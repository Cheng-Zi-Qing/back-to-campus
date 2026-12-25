import { addPlane } from "./curvedBands";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, sweepGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type ZigzagCanopy = Readonly<{
  outline: readonly PlanPoint[]; top: number; lip: number; soffit: number; taper: number;
  columns: readonly PlanPoint[]; columnWide: number; foot: number; edge?: FacadeMaterial; underside?: FacadeMaterial; column?: FacadeMaterial;
}>;
const JOINT = { step: 0.3, wide: 0.012, out: 0.004 } as const;

export function addZigzagCanopy(kit: Kit, { outline, top, lip, soffit, taper, columns, columnWide, foot, edge = "paleMetal", underside = "panel", column = "precast" }: ZigzagCanopy): void {
  kit.add(edge, sweepGeometry({ path: outline, closed: true, profile: [{ out: -taper, y: soffit }, { out: 0, y: lip }, { out: 0, y: top }] }));
  addPlane(kit, { outline, height: top, material: "roof", facing: "up" });
  addPlane(kit, { outline: offsetPath(outline, true, -taper), height: soffit, material: underside, facing: "down" });
  const half = columnWide / 2;
  for (const { x, z } of columns) {
    const plot = { x: [x - half, x + half], z: [z - half, z + half] } as const;
    const frame = frameOf(plot, "south");
    addBox(kit, frame, column, { x: half, bottom: foot, top: soffit, width: columnWide, back: -columnWide, front: 0 });
    for (const side of ["north", "east", "south", "west"] as const) {
      for (let along = JOINT.step; along < columnWide - 0.05; along += JOINT.step) addBox(kit, frameOf(plot, side), "concrete", { x: along, bottom: foot, top: soffit, width: JOINT.wide, back: 0, front: JOINT.out });
    }
  }
}
