import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addGlazedWall } from "./glazedWall";
import type { FacadeFrame } from "./parts";

export type ShadedWindows = Readonly<{
  foot: number; top: number; wall: FacadeMaterial; frameMaterial: FacadeMaterial;
  columns: readonly number[]; sills: readonly number[]; width: number; height: number; shade: number;
}>;
const DEPTH = 0.3;
const SHADE = { below: 0.45, thick: 0.09, beyond: 0.25 } as const;

export function addShadedWindows(kit: Kit, frame: FacadeFrame, { foot, top, wall, frameMaterial, columns, sills, width, height, shade }: ShadedWindows): void {
  const spots = sills.flatMap((bottom) => columns.map((x) => ({ x, bottom })));
  addGlazedWall(kit, frame, { foot, top, wall, frameMaterial, depth: DEPTH, glazing: spots.map((spot) => ({ opening: { ...spot, width, height }, columns: 2, rows: 1 })) });
  for (const { x, bottom } of spots) {
    const level = bottom + height - SHADE.below;
    addBox(kit, frame, frameMaterial, { x, bottom: level, top: level + SHADE.thick, width: width + 2 * SHADE.beyond, back: -0.1, front: shade });
  }
}
