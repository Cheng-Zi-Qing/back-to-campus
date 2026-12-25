import { requirePresent } from "../invariant";
import { addBox, addCurtain, addGlassDoors } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, sweepGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type PathDoor = Readonly<{ span: number; at: number; leaves: 1 | 2 }>;
export type GlazedPath = Readonly<{
  path: readonly PlanPoint[]; foot: number; bottom: number; top: number; bay: number; rails: readonly number[];
  frameMaterial: FacadeMaterial; doors?: readonly PathDoor[];
}>;
const KERB = { out: 0.2, back: 0.3 } as const;
const LEAF = { wide: 1.05, high: 2.3, frame: 0.09 } as const;

export function addGlazedPath(kit: Kit, { path, foot, bottom, top, bay, rails, frameMaterial, doors = [] }: GlazedPath): void {
  kit.add("concrete", sweepGeometry({ path, closed: false, profile: [{ out: KERB.out, y: foot }, { out: KERB.out, y: bottom }, { out: -KERB.back, y: bottom }] }));
  path.slice(1).forEach((to, span) => {
    const frame = facadeFrame(requirePresent(path[span], "glass line start"), to);
    const middle = { x: frame.width / 2, width: frame.width };
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom, top, columns: Math.max(1, Math.round(frame.width / bay)), rows: 1, frameMaterial });
    for (const level of rails) addBox(kit, frame, frameMaterial, { ...middle, bottom: level - 0.035, top: level + 0.035, back: 0.08, front: 0.16 });
    for (const door of doors.filter((candidate) => candidate.span === span)) {
      const x = frame.width * door.at;
      if (door.leaves === 2) addGlassDoors(kit, frame, { x, floor: bottom, frameMaterial: "paleDoor" });
      else addSingleGlassDoor(kit, frame, { x, floor: bottom });
    }
  });
}

export function addSingleGlassDoor(kit: Kit, frame: FacadeFrame, { x, floor }: Readonly<{ x: number; floor: number }>): void {
  const { wide, high, frame: rim } = LEAF;
  addBox(kit, frame, "paleDoor", { x, bottom: floor, top: floor + high, width: wide, back: 0.17, front: 0.22 });
  addBox(kit, frame, "curtainGlass", { x, bottom: floor + 0.25, top: floor + high - rim, width: wide - 2 * rim, back: 0.22, front: 0.24 });
  addBox(kit, frame, "steel", { x: x - wide / 2 + 0.16, bottom: floor + 0.85, top: floor + 1.4, width: 0.04, back: 0.24, front: 0.31 });
}
