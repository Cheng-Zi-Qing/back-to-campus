import { addPlane } from "./curvedBands";
import { frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { sweepGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type ParapetBlock = Readonly<{ plot: Plot; foot: number; top: number; drop: number; wall: FacadeMaterial; coping: FacadeMaterial; ownWalls?: readonly Side[] }>;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const COPING = { high: 0.2, out: 0.07, thick: 0.45 } as const;

export function cornersOf({ x: [west, east], z: [north, south] }: Plot): readonly PlanPoint[] {
  return [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }];
}

export function addPlainWall(kit: Kit, frame: FacadeFrame, { bottom, top, material }: Readonly<{ bottom: number; top: number; material: FacadeMaterial }>): void {
  kit.add(material, wallGeometry({ width: frame.width, bottom, top, openings: [], reveal: 0 }), frame.matrix);
}

export function addParapetBlock(kit: Kit, { plot, foot, top, drop, wall, coping, ownWalls = [] }: ParapetBlock): void {
  const path = cornersOf(plot);
  for (const side of SIDES) if (!ownWalls.includes(side)) addPlainWall(kit, frameOf(plot, side), { bottom: foot, top, material: wall });
  kit.add(wall, sweepGeometry({ path, closed: true, profile: [{ out: -COPING.thick, y: top }, { out: -COPING.thick, y: top - drop }] }));
  kit.add(coping, sweepGeometry({ path, closed: true, profile: [{ out: 0, y: top - COPING.high }, { out: COPING.out, y: top - COPING.high }, { out: COPING.out, y: top }, { out: -COPING.thick - COPING.out, y: top }, { out: -COPING.thick - COPING.out, y: top - COPING.high }] }));
  addPlane(kit, { outline: path, height: top - drop, material: "roof", facing: "up" });
}
