import { addDiscLamp } from "../../../src/architecture/discLamp";
import { addBox } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { addIronFence } from "../../../src/architecture/ironFence";
import { addPlane } from "../../../src/architecture/curvedBands";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";
import { requirePresent } from "../../../src/invariant";
import { BRICK } from "./kinnickShell";

const MIDDLE = -1242.3;
const PIER = { wide: 0.8, z: 461, foot: 7.6, top: 12.5, cap: 0.18 } as const;
const PIERS = [-3.9, -1.1, 1.1, 3.9] as const;
const GATE = { foot: 8.45, high: 3.4 } as const;
const FENCE = { z: 461, foot: 8.35, high: 2.95, inner: 4.3, west: 42, east: 34 } as const;
const PLANTER = { near: 463.4, far: 473, path: 0.85, narrow: 3, wide: 6.2, rim: 0.4, foot: 8.2, top: 9.55, soil: 9.4 } as const;
const LAMP = { apart: 14, z: 476, foot: 9.04, high: 5.2 } as const;
const HALF_THICK = 0.15;

const fenceRuns = [[MIDDLE - FENCE.west, MIDDLE - FENCE.inner], [MIDDLE + FENCE.inner, MIDDLE + FENCE.east]] as const;
const planterCorners = (side: -1 | 1): PlanPoint[] => {
  const corners = [
    { x: MIDDLE + side * PLANTER.path, z: PLANTER.near }, { x: MIDDLE + side * PLANTER.narrow, z: PLANTER.near },
    { x: MIDDLE + side * PLANTER.wide, z: PLANTER.far }, { x: MIDDLE + side * PLANTER.path, z: PLANTER.far },
  ];
  return side === 1 ? corners : corners.toReversed();
};
const boxRing = (west: number, east: number): Ring => [[west, FENCE.z - HALF_THICK], [east, FENCE.z - HALF_THICK], [east, FENCE.z + HALF_THICK], [west, FENCE.z + HALF_THICK]];

export const SOUTH_GATE_WALLS: readonly Ring[] = [...fenceRuns.map(([west, east]) => boxRing(west, east)), ...([-1, 1] as const).map((side): Ring => planterCorners(side).map(({ x, z }) => [x, z]))];

export function addSouthGate(kit: Kit): void {
  const line = facadeFrame({ x: MIDDLE - 5, z: PIER.z }, { x: MIDDLE + 5, z: PIER.z });
  const half = PIER.wide / 2;
  for (const offset of PIERS) {
    addBox(kit, line, BRICK, { x: 5 + offset, bottom: PIER.foot, top: PIER.top, width: PIER.wide, back: -half, front: half });
    addBox(kit, line, "precast", { x: 5 + offset, bottom: PIER.top, top: PIER.top + PIER.cap, width: PIER.wide + 0.16, back: -half - 0.08, front: half + 0.08 });
  }
  PIERS.slice(1).forEach((offset, index) => {
    const from = requirePresent(PIERS[index], "pier beside the gate") + half;
    addIronFence(kit, { from: { x: MIDDLE + from, z: PIER.z }, to: { x: MIDDLE + offset - half, z: PIER.z }, foot: GATE.foot, high: GATE.high });
  });
  for (const [west, east] of fenceRuns) addIronFence(kit, { from: { x: west, z: FENCE.z }, to: { x: east, z: FENCE.z }, foot: FENCE.foot, high: FENCE.high });
  for (const side of [-1, 1] as const) {
    addPlanter(kit, planterCorners(side));
    addDiscLamp(kit, { spot: { x: MIDDLE + side * LAMP.apart, z: LAMP.z }, foot: LAMP.foot, high: LAMP.high });
  }
}

function addPlanter(kit: Kit, corners: readonly PlanPoint[]): void {
  addPlane(kit, { outline: corners, height: PLANTER.soil, material: "rubbleStone", facing: "up" });
  corners.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(corners[(index + 1) % corners.length], "planter corner"));
    addBox(kit, frame, "precast", { x: frame.width / 2, bottom: PLANTER.foot, top: PLANTER.top, width: frame.width, back: -PLANTER.rim / 2, front: PLANTER.rim / 2 });
  });
}
