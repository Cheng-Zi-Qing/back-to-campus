import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import type { FacadeFrame } from "../../../src/architecture/parts";

type LampPier = Readonly<{ along: number; out: number; top: number; foot: number; stone: FacadeMaterial }>;

export function addLampPier(kit: Kit, frame: FacadeFrame, { along: x, out: middle, top, foot, stone }: LampPier): void {
  addBox(kit, frame, stone, { x, bottom: foot, top, width: 1, back: middle - 0.5, front: middle + 0.5 });
  addBox(kit, frame, stone, { x, bottom: top - 0.35, top: top - 0.1, width: 1.16, back: middle - 0.58, front: middle + 0.58 });
  addBox(kit, frame, "downlight", { x, bottom: top + 0.2, top: top + 0.85, width: 0.36, back: middle - 0.18, front: middle + 0.18 });
  for (const [bottom, high, wide] of [[0, 0.2, 0.5], [0.85, 1, 0.74], [1, 1.12, 0.46]] as const) addBox(kit, frame, "darkGreen", { x, bottom: top + bottom, top: top + high, width: wide, back: middle - wide / 2, front: middle + wide / 2 });
  for (const [across, out] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) addBox(kit, frame, "darkGreen", { x: x + across * 0.24, bottom: top + 0.2, top: top + 0.85, width: 0.07, back: middle + out * 0.24 - 0.035, front: middle + out * 0.24 + 0.035 });
}
