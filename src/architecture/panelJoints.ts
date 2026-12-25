import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type PanelWall = Readonly<{ left: number; right: number; bottom: number; top: number; panel: Readonly<{ wide: number; high: number }>; out?: number; material?: FacadeMaterial }>;
const JOINT = { wide: 0.04, proud: 0.012 } as const;

const between = (from: number, to: number, step: number): number[] => {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count - 1 }, (_, index) => from + ((to - from) * (index + 1)) / count);
};

export const jointLines = ({ left, right, bottom, top, panel }: PanelWall): Readonly<{ upright: number[]; level: number[] }> =>
  ({ upright: between(left, right, panel.wide), level: between(bottom, top, panel.high) });

export function addPanelJoints(kit: Kit, frame: FacadeFrame, wall: PanelWall): void {
  const { left, right, bottom, top, out = 0, material = "lightMetal" } = wall;
  const { upright, level } = jointLines(wall);
  const [back, front] = [out, out + JOINT.proud];
  for (const x of upright) addBox(kit, frame, material, { x, bottom, top, width: JOINT.wide, back, front });
  for (const y of level) addBox(kit, frame, material, { x: (left + right) / 2, bottom: y - JOINT.wide / 2, top: y + JOINT.wide / 2, width: right - left, back, front });
}
