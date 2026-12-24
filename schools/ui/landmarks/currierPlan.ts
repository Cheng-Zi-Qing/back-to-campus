import type { Plot } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const CURRIER_ID = 119275844;
export const FOOT = -4;
export const FLOOR = 4.8;
export const WALL_TOP = 18.2;
export const RIDGE = 22.3;
export const LEVEL = { string: 8.7, band: 15.4 } as const;
export const UPPER_ROWS = [{ sill: 15.75, height: 1.6 }, { sill: 12.5, height: 1.75 }, { sill: 9.4, height: 1.75 }] as const;
export const GROUND_ROW = { sill: 5.7, height: 1.9 } as const;
export const MATERIAL = { brick: "redBrick", stone: "precast", white: "paleMetal", roof: "greenShingle" } as const;

export const SOUTH_WING = { x: [38.55, 102], z: [-533.2, -517.4] } as const satisfies Plot;
export const NORTH_WING = { x: [38.2, 103], z: [-607.9, -593.3] } as const satisfies Plot;
export const EAST_WING = { x: [98.7, 115.3], z: [-595, -529.7] } as const satisfies Plot;
export const BAY = { x: [59.96, 73], z: [-520, -516.45] } as const satisfies Plot;
export const STAIR = { x: [35.7, 38.3], z: [-603.1, -597.8] } as const satisfies Plot;
export const PENTHOUSE = { x: [83, 87], z: [-561, -556] } as const satisfies Plot;
export const CORE_WEST: readonly PlanPoint[] = [
  { x: 77.7, z: -547.7 }, { x: 68.69, z: -547.81 }, { x: 65.34, z: -551.04 }, { x: 65.57, z: -573.8 }, { x: 68.92, z: -577.26 }, { x: 77.7, z: -577.1 },
];
export const CORE_EAST: readonly PlanPoint[] = [
  { x: 98.8, z: -533.3 }, { x: 91, z: -533.3 }, { x: 91, z: -537.2 }, { x: 87.4, z: -540.33 }, { x: 77.62, z: -540.33 },
  { x: 77.62, z: -584.3 }, { x: 87.7, z: -584.3 }, { x: 91.3, z: -588 }, { x: 91.3, z: -593.2 }, { x: 98.8, z: -593.2 },
];
export const REAR_STAIR = { x: [97, 100.8], z: [-567, -559.6] } as const satisfies Plot;
export const WEST_AREAWAY = { x: [32.4, 35.8], z: [-603, -598] } as const satisfies Plot;
export const LIGHT_WELL = { x: [50, 62], z: [-516.9, -509.9] } as const satisfies Plot;
export const NORTH_SEAM = 71;
export const REAR_STOREY = { top: 21.1, setBack: 0.7, row: { sill: 18.95, height: 1.5 } } as const;
export const RAISED_REARS = {
  north: NORTH_WING,
  south: { x: [SOUTH_WING.x[0], 70.5], z: SOUTH_WING.z },
  east: { x: EAST_WING.x, z: [EAST_WING.z[0], -559.6] },
} as const satisfies Readonly<Record<string, Plot>>;

export const PAVILION = { x: [-9.19, 9.19], z: [-20, 0] } as const satisfies Plot;
export const PAVILION_SITE = createTurnedSite({ center: { x: 110.4, z: -521.58 }, turn: 0.798 });
export const NORTH_CORNER = { x: [-8.95, 8.95], z: [-16, 0] } as const satisfies Plot;
export const NORTH_CORNER_SITE = createTurnedSite({ center: { x: 111.08, z: -602.97 }, turn: 2.343 });

export const DORMERS = {
  south: [42, 48, 54.5, 61, 69, 76.5, 83, 89, 95.5],
  north: [41, 46.5, 53, 59.5, 66, 72, 78, 84, 90, 96],
  east: [-593, -588, -583, -578, -573, -568, -563, -558, -553, -548, -543, -538, -533.5],
} as const;
