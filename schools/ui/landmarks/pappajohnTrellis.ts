import { addBox, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Side } from "../../../src/architecture/facade";
import { boxBetween } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { plotAround } from "../../../src/architecture/slabCrown";

const TIERS = [{ half: 3.6, bottom: 7 }, { half: 2.6, bottom: 8 }, { half: 1.6, bottom: 9 }] as const;
const CUBE = 0.86;
const PITCH = 1.03;
const BAR = 0.13;
const PIER = { at: 2.7, half: 0.5, foot: 2, top: 7 } as const;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const FRAME_COLOR: FacadeMaterial = "darkGreen";

export function addTrellis(kit: Kit, center: PlanPoint, stone: FacadeMaterial): void {
  for (const [east, south] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const [x, z] = [center.x + east * PIER.at, center.z + south * PIER.at];
    kit.add(stone, boxBetween([x - PIER.half, PIER.foot, z - PIER.half], [x + PIER.half, PIER.top, z + PIER.half]));
  }
  for (const tier of TIERS) for (const side of SIDES) addCubeRow(kit, { center, side, ...tier });
  for (const across of [-2.4, -1.2, 0, 1.2, 2.4]) {
    kit.add(FRAME_COLOR, boxBetween([center.x + across - 0.06, 7, center.z - 3.3], [center.x + across + 0.06, 7.15, center.z + 3.3]));
    kit.add(FRAME_COLOR, boxBetween([center.x - 3.3, 7.15, center.z + across - 0.06], [center.x + 3.3, 7.3, center.z + across + 0.06]));
  }
}

function addCubeRow(kit: Kit, { center, side, half, bottom }: Readonly<{ center: PlanPoint; side: Side; half: number; bottom: number }>): void {
  const frame = frameOf(plotAround(center, half), side);
  const count = Math.floor((2 * half) / PITCH);
  const top = bottom + CUBE;
  for (let index = 0; index < count; index++) {
    const x = half + (index - (count - 1) / 2) * PITCH;
    for (const front of [0, BAR - CUBE]) {
      for (const end of [-1, 1]) addBox(kit, frame, FRAME_COLOR, { x: x + (end * (CUBE - BAR)) / 2, bottom, top, width: BAR, back: front - BAR, front });
      for (const level of [bottom, top - BAR]) addBox(kit, frame, FRAME_COLOR, { x, bottom: level, top: level + BAR, width: CUBE - 2 * BAR, back: front - BAR, front });
    }
  }
}
