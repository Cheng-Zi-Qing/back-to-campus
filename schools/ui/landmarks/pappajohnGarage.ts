import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addGarageEntrance } from "../../../src/architecture/garageEntrance";
import { addGateIsland, addGuardPost, addStreetSign } from "../../../src/architecture/gateIsland";
import { boxBetween, facadeFrame, quadsGeometry } from "../../../src/architecture/parts";
import type { Opening } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";
import { addLampPier } from "./pappajohnLamps";

const WALL_X = 112.2;
const NORTH_END = -201.7;
const SOUTH_END = -189.1;
export const GARAGE_FRAME = facadeFrame({ x: WALL_X, z: NORTH_END }, { x: WALL_X, z: SOUTH_END });
const along = (z: number): number => SOUTH_END - z;
const outFrom = (x: number): number => x - WALL_X;

const MOUTH = { south: -191.57, north: -199.07, floor: 0.72, top: 2.68, beamBottom: 2.5, face: 0.36, jamb: 0.4 } as const;
const MOUTH_WIDTH = MOUTH.south - MOUTH.north;
const MOUTH_MIDDLE = along((MOUTH.south + MOUTH.north) / 2);
export const GARAGE_GATEWAY: Opening = { x: MOUTH_MIDDLE, bottom: MOUTH.floor - 0.3, width: MOUTH_WIDTH, height: MOUTH.top - MOUTH.floor + 0.3 };
const CLEARANCE_BAR = { z: -195.5, wide: 2.3, height: 2.96, dashes: [-0.85, -0.6, -0.32, 0.62, 0.85] } as const;

type LowWall = Readonly<{ x: readonly [number, number]; z: readonly [number, number]; top: number }>;
const WALL_FOOT = -0.6;
const LOW_WALLS: readonly LowWall[] = [
  { x: [112.5, 118], z: [-191.57, -191.2], top: 1.48 },
  { x: [112.5, 118], z: [-199.44, -199.07], top: 1.52 },
  { x: [115.9, 116.4], z: [-189, -182.6], top: 1.6 },
  { x: [112.6, 116.4], z: [-189, -188.6], top: 1.6 },
  { x: [112.6, 116.4], z: [-183, -182.6], top: 1.6 },
];
const PIERS = [{ x: 118.34, z: -191.13, top: 3.57 }, { x: 118.34, z: -199.49, top: 3.57 }] as const;
const PIER = { foot: -0.6, wide: 0.72 } as const;
const GUARD_POSTS = [{ x: 118.1, z: -191.78, top: 2.42 }, { x: 113, z: -198.6, top: 1.88 }, { x: 113.35, z: -198.7, top: 1.88 }] as const;
const POST_FOOT = 0.6;
const ISLAND = { z: [-196, -194.9], x: [113, 117.6], foot: 0.4, top: 1.2 } as const;
const ISLAND_POSTS = [{ x: 117.3, z: -195.64, top: 2.38 }, { x: 115.6, z: -195.1, top: 2.21 }, { x: 115.1, z: -195.03, top: 2.18 }, { x: 114.1, z: -195.75, top: 2.18 }, { x: 113.5, z: -195.75, top: 2.18 }] as const;
const CABINETS = [{ x: 115, z: -195.45, top: 2.12 }, { x: 113.8, z: -195.2, top: 2.05 }] as const;
const ARMS = [{ from: -195, to: -191.87, x: 115, height: 1.77 }, { from: -195.8, to: -198.05, x: 115, height: 1.76 }] as const;
const PERMIT_SIGN = { x: 118.5, z: -195.5, foot: 0.98, top: 3.38 } as const;
const BED_SHRUBS = [
  { x: 117.2, z: -190.4, height: 2.3, crownRadius: 0.75 }, { x: 115.6, z: -190.3, height: 1.1, crownRadius: 0.7 }, { x: 113.7, z: -190.3, height: 1, crownRadius: 0.7 },
  { x: 117, z: -200.3, height: 1.9, crownRadius: 0.7 }, { x: 115.3, z: -200.5, height: 1.5, crownRadius: 0.7 }, { x: 113.7, z: -200.4, height: 1.2, crownRadius: 0.7 },
  { x: 117.2, z: -201.6, height: 1.4, crownRadius: 0.8 }, { x: 115.6, z: -202.8, height: 0.8, crownRadius: 0.9 }, { x: 113.9, z: -202.4, height: 0.8, crownRadius: 0.9 },
  ...[-183.4, -184.9, -186.4, -187.9].map((z) => ({ x: 117.2, z, height: 0.45, crownRadius: 0.55 })),
] as const;
export const pappajohnPlants = BED_SHRUBS.map((shrub) => ({ ...shrub, species: "shrub" as const }));

const MULCH_BEDS = [
  [[116.4, 1, -190.7], [116.4, 0.74, -182.6], [118, 0.68, -182.6], [118, 0.94, -190.7]],
  [[113, 1.6, -203], [113, 1.3, -199.9], [118.6, 1.25, -199.9], [118.6, 1.4, -203]],
] as const;

const ringAround = ({ x: [west, east], z: [north, south] }: Pick<LowWall, "x" | "z">): Ring => [[west, north], [east, north], [east, south], [west, south]];
export const garageWalls: readonly Ring[] = [
  ...LOW_WALLS,
  { x: ISLAND.x, z: ISLAND.z },
  ...PIERS.map(({ x, z }): Pick<LowWall, "x" | "z"> => ({ x: [x - PIER.wide / 2, x + PIER.wide / 2], z: [z - PIER.wide / 2, z + PIER.wide / 2] })),
].map(ringAround);

type Spot = Readonly<{ x: number; z: number; top: number }>;
const standing = ({ x, z, top }: Spot, foot: number) => ({ along: along(z), out: outFrom(x), foot, top });

export function addGarage(kit: Kit, stone: FacadeMaterial): void {
  addGarageEntrance(kit, GARAGE_FRAME, { x: MOUTH_MIDDLE, width: MOUTH_WIDTH, floor: MOUTH.floor, top: MOUTH.top, face: MOUTH.face, stone, beamBottom: MOUTH.beamBottom, jamb: MOUTH.jamb, clearanceBarAt: along(CLEARANCE_BAR.z), clearanceBarWide: CLEARANCE_BAR.wide });
  for (const aside of CLEARANCE_BAR.dashes) addBox(kit, GARAGE_FRAME, "downlight", { x: along(CLEARANCE_BAR.z) + aside, bottom: CLEARANCE_BAR.height, top: CLEARANCE_BAR.height + 0.05, width: 0.14, back: 0.5, front: 0.53 });
  for (const { x: [west, east], z: [north, south], top } of LOW_WALLS) kit.add(stone, boxBetween([west, WALL_FOOT, north], [east, top, south]));
  for (const pier of PIERS) addLampPier(kit, GARAGE_FRAME, { ...standing(pier, PIER.foot), stone, wide: PIER.wide });
  for (const post of GUARD_POSTS) addGuardPost(kit, GARAGE_FRAME, standing(post, POST_FOOT));
  addGateIsland(kit, GARAGE_FRAME, {
    along: along((ISLAND.z[0] + ISLAND.z[1]) / 2), width: ISLAND.z[1] - ISLAND.z[0], back: outFrom(ISLAND.x[0]), front: outFrom(ISLAND.x[1]), foot: ISLAND.foot, top: ISLAND.top,
    posts: ISLAND_POSTS.map((post) => standing(post, ISLAND.top)),
    cabinets: CABINETS.map((cabinet) => standing(cabinet, ISLAND.top)),
    arms: ARMS.map(({ from, to, x, height }) => ({ from: along(from), to: along(to), out: outFrom(x), height })),
  });
  addStreetSign(kit, GARAGE_FRAME, standing(PERMIT_SIGN, PERMIT_SIGN.foot));
  kit.add("darkTimber", quadsGeometry(MULCH_BEDS));
  addAreaDoor(kit);
}

const AREA_DOOR = { z: -185.45, wall: 113.05, bottom: 0.3, leafTop: 2.2, top: 2.4, wide: 1.9 } as const;

function addAreaDoor(kit: Kit): void {
  const { z, wall, bottom, leafTop, top, wide } = AREA_DOOR;
  const [x, face] = [along(z), outFrom(wall) + 0.36];
  addBox(kit, GARAGE_FRAME, "darkGreen", { x, bottom, top, width: wide, back: face, front: face + 0.05 });
  addBox(kit, GARAGE_FRAME, "glass", { x, bottom: leafTop + 0.03, top: top - 0.03, width: wide - 0.14, back: face + 0.05, front: face + 0.06 });
  for (const leaf of [-1, 1]) {
    for (const pane of [-1, 0, 1]) {
      const at = x + leaf * wide / 4 + pane * 0.26;
      addBox(kit, GARAGE_FRAME, "glass", { x: at, bottom: 1.85, top: 2.05, width: 0.17, back: face + 0.05, front: face + 0.06 });
      addBox(kit, GARAGE_FRAME, "glass", { x: at, bottom: 1.05, top: 1.72, width: 0.17, back: face + 0.05, front: face + 0.06 });
    }
  }
}
