import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import type { FacadeFrame } from "../../../src/architecture/parts";

type LampPier = Readonly<{ along: number; out: number; top: number; foot: number; stone: FacadeMaterial; wide?: number }>;

const PIER_WIDE = 1;
const CAP = { high: 0.27, over: 0.05 } as const;
const JOINTS_BELOW = [0.88, 1.2, 1.79, 2.1] as const;
const JOINT = { high: 0.05, deep: 0.03 } as const;
const PLATES = [[0, 0.06, 0.4], [0.06, 0.2, 0.17], [0.2, 0.26, 0.5], [0.26, 0.34, 0.66], [0.92, 0.98, 0.6], [0.98, 1.06, 0.68], [1.06, 1.1, 0.5], [1.1, 1.15, 0.58], [1.15, 1.2, 0.42]] as const;
const GLASS = { bottom: 0.34, top: 0.92, half: 0.2 } as const;

export function addLampPier(kit: Kit, frame: FacadeFrame, { along: x, out: middle, top, foot, stone, wide = PIER_WIDE }: LampPier): void {
  const square = (material: FacadeMaterial, [bottom, high]: readonly [number, number], size: number): void =>
    addBox(kit, frame, material, { x, bottom, top: high, width: size, back: middle - size / 2, front: middle + size / 2 });
  const joints = JOINTS_BELOW.map((below) => top - below).filter((height) => height > foot + JOINT.high);
  const levels = [top - CAP.high, ...joints, foot];
  square(stone, [top - CAP.high, top], wide + 2 * CAP.over);
  levels.slice(1).forEach((bottom, index) => square(stone, [bottom + (bottom === foot ? 0 : JOINT.high), levels[index] ?? top], wide));
  for (const joint of joints) square("darkRoof", [joint, joint + JOINT.high], wide - 2 * JOINT.deep);
  square("frostedGlass", [top + GLASS.bottom, top + GLASS.top], 2 * GLASS.half);
  for (const [bottom, high, size] of PLATES) square("darkGreen", [top + bottom, top + high], size);
  for (const [across, out] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    addBox(kit, frame, "darkGreen", { x: x + across * 0.23, bottom: top + GLASS.bottom, top: top + GLASS.top, width: 0.09, back: middle + out * 0.23 - 0.045, front: middle + out * 0.23 + 0.045 });
  }
}
