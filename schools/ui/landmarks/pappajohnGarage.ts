import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addGarageEntrance } from "../../../src/architecture/garageEntrance";
import { boxBetween, facadeFrame } from "../../../src/architecture/parts";
import type { Opening } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";
import { addLampPier } from "./pappajohnLamps";

const WALL_X = 112.2;
const NORTH_END = -201.7;
const SOUTH_END = -189.1;
export const GARAGE_FRAME = facadeFrame({ x: WALL_X, z: NORTH_END }, { x: WALL_X, z: SOUTH_END });
const along = (z: number): number => SOUTH_END - z;
const outFrom = (x: number): number => x - WALL_X;

const MOUTH = { south: -190.6, north: -198.55, floor: 0.72, top: 2.64, beamBottom: 2.2, face: 0.36 } as const;
const MOUTH_WIDTH = MOUTH.south - MOUTH.north;
const MOUTH_MIDDLE = along((MOUTH.south + MOUTH.north) / 2);
export const GARAGE_GATEWAY: Opening = { x: MOUTH_MIDDLE, bottom: MOUTH.floor - 0.3, width: MOUTH_WIDTH, height: MOUTH.top - MOUTH.floor + 0.3 };
const CLEARANCE_BAR_Z = -194.92;

type LowWall = Readonly<{ x: readonly [number, number]; z: readonly [number, number] }>;
const LOW_WALL = { foot: -0.6, top: 1.38 } as const;
const LOW_WALLS: readonly LowWall[] = [
  { x: [112.6, 114.5], z: [-185.6, -185.25] },
  { x: [114.15, 114.5], z: [-192.25, -185.25] },
  { x: [114.5, 117.1], z: [-192.25, -191.9] },
  { x: [113, 117.1], z: [-201.95, -201.6] },
];
const PIERS = [-192.6, -201.9].map((z) => ({ x: 117.55, z }));
const PIER = { top: 3.7, foot: -0.6, half: 0.5 } as const;
const GUARD_POSTS = [{ x: 112.95, z: -196.55 }, { x: 113, z: -198.85 }, { x: 113, z: -190.3 }] as const;
const GUARD_POST = { top: 1.95, thick: 0.17 } as const;
const PERMIT_SIGN = { x: 113.9, z: -200.1, top: 3.6 } as const;

const ringAround = ({ x: [west, east], z: [north, south] }: LowWall): Ring => [[west, north], [east, north], [east, south], [west, south]];
export const garageWalls: readonly Ring[] = [
  ...LOW_WALLS,
  ...PIERS.map(({ x, z }): LowWall => ({ x: [x - PIER.half, x + PIER.half], z: [z - PIER.half, z + PIER.half] })),
].map(ringAround);

export function addGarage(kit: Kit, stone: FacadeMaterial): void {
  addGarageEntrance(kit, GARAGE_FRAME, { x: MOUTH_MIDDLE, width: MOUTH_WIDTH, floor: MOUTH.floor, top: MOUTH.top, face: MOUTH.face, stone, beamBottom: MOUTH.beamBottom, clearanceBarAt: along(CLEARANCE_BAR_Z) });
  for (const { x: [west, east], z: [north, south] } of LOW_WALLS) kit.add(stone, boxBetween([west, LOW_WALL.foot, north], [east, LOW_WALL.top, south]));
  for (const { x, z } of PIERS) addLampPier(kit, GARAGE_FRAME, { along: along(z), out: outFrom(x), top: PIER.top, foot: PIER.foot, stone });
  for (const { x, z } of GUARD_POSTS) addPost(kit, { x, z, bottom: 0, top: GUARD_POST.top, thick: GUARD_POST.thick, material: "goldPanel" });
  addPermitSign(kit);
}

type Post = Readonly<{ x: number; z: number; bottom: number; top: number; thick: number; material: FacadeMaterial }>;

function addPost(kit: Kit, { x, z, bottom, top, thick, material }: Post): void {
  addBox(kit, GARAGE_FRAME, material, { x: along(z), bottom, top, width: thick, back: outFrom(x) - thick / 2, front: outFrom(x) + thick / 2 });
}

function addPermitSign(kit: Kit): void {
  const { x, z, top } = PERMIT_SIGN;
  addPost(kit, { x, z, bottom: 0, top, thick: 0.06, material: "bronze" });
  for (const [material, upper, high] of [["redPanel", top, 0.42], ["paleMetal", top - 0.46, 0.55]] as const) {
    addBox(kit, GARAGE_FRAME, material, { x: along(z), bottom: upper - high, top: upper, width: 0.42, back: outFrom(x) + 0.03, front: outFrom(x) + 0.05 });
  }
}
