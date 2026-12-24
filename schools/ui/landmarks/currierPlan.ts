import type { Plot } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const CURRIER_ID = 119275844;
export const FOOT = -4;
export const FLOOR = 5;
export const WALL_TOP = 18.2;
export const RIDGE = 22.3;
export const LEVEL = { string: 8.7, band: 15.4 } as const;
export const UPPER_ROWS = [{ sill: 15.75, height: 1.6 }, { sill: 12.5, height: 1.75 }, { sill: 9.4, height: 1.75 }] as const;
export const GROUND_ROW = { sill: 5.7, height: 1.9 } as const;
export const MATERIAL = { brick: "brownBrick", stone: "precast", white: "paleMetal", roof: "greenShingle" } as const;

export const SOUTH_WING = { x: [38.55, 102], z: [-533.2, -517.4] } as const satisfies Plot;
export const NORTH_WING = { x: [38.2, 103], z: [-607.9, -593.3] } as const satisfies Plot;
export const EAST_WING = { x: [97.5, 115.3], z: [-595, -529.7] } as const satisfies Plot;
export const BAY = { x: [59.96, 73], z: [-520, -516.45] } as const satisfies Plot;
export const STAIR = { x: [35.7, 38.3], z: [-603.1, -597.8] } as const satisfies Plot;
export const PENTHOUSE = { x: [83, 87], z: [-561, -556] } as const satisfies Plot;
export const CORE: readonly PlanPoint[] = [
  { x: 98, z: -540.3 }, { x: 77.62, z: -540.33 }, { x: 77.62, z: -547.7 }, { x: 68.69, z: -547.81 }, { x: 65.34, z: -551.04 }, { x: 65.57, z: -573.8 },
  { x: 68.92, z: -577.26 }, { x: 77.8, z: -577.1 }, { x: 77.8, z: -584.3 }, { x: 98, z: -584.2 },
];

export const PAVILION = { x: [-9.19, 9.19], z: [-20, 0] } as const satisfies Plot;
export const PAVILION_SITE = createTurnedSite({ center: { x: 110.4, z: -521.58 }, turn: 0.798 });
export const NORTH_CORNER = { x: [-8.95, 8.95], z: [-16, 0] } as const satisfies Plot;
export const NORTH_CORNER_SITE = createTurnedSite({ center: { x: 111.08, z: -602.97 }, turn: 2.343 });

export const DORMERS = {
  south: [42, 48, 54.5, 61, 69, 76.5, 83, 89, 95.5],
  north: [41, 46.5, 53, 59.5, 66, 72, 78, 84, 90, 96],
  east: [-593, -588, -583, -578, -573, -568, -563, -558, -553, -548, -543, -538, -533.5],
} as const;
