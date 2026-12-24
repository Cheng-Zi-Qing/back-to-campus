import type { Plot } from "../../../src/architecture/facade";
import { evenly } from "../../../src/architecture/glazedWall";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const SITE = createTurnedSite({ center: { x: -650, z: -140 }, turn: -0.11775 });

export const FOOT = 1;
export const ROOF = 39.2;
export const FLOOR_PITCH = 4.47;
export const FLOORS = evenly({ count: 5, start: 0, pitch: FLOOR_PITCH });
export const SILL = 11.8;
export const LOW_ROOF = 11.8;

export const RECESS = { wall: 6.6, soffit: 37.5, south: 20.3 } as const;
export const MAIN_OUTLINE: readonly PlanPoint[] = [
  { x: -11, z: -31.5 }, { x: 8.2, z: -31.5 }, { x: 8.2, z: 27 }, { x: -21, z: 27 }, { x: -21, z: RECESS.south },
  { x: -14.3, z: RECESS.south }, { x: -14.3, z: -18.3 }, { x: -21, z: -18.3 }, { x: -21, z: -25.5 }, { x: -11, z: -25.5 },
];
export const WEST_LOW: Plot = { x: [-21, -14.3], z: [-18.3, RECESS.south] };
export const WEST_LOW_TOP = 33.5;
export const PODIUM = { x: [RECESS.wall, 14.5], z: [-31, 26.6] } as const satisfies Plot;
export const PODIUM_TOP = 8;
export const BAYS = { centers: evenly({ count: 8, start: -27.5, pitch: 6.45 }), half: 1.65, front: 8.6, bottom: 9.6, top: 34 } as const;
export const PENTHOUSES: readonly Plot[] = [[-18, -13.5], [-5.5, 0], [7.5, 12.5]].map(([north = 0, south = 0]) => ({ x: [-10.5, 3.5], z: [north, south] }));

export const TOWER = { bottom: 14.2, top: 33.7, ribbons: evenly({ count: 4, start: 16.3, pitch: FLOOR_PITCH }).map((sill) => [sill, sill + 2.2] as const) } as const;
export const SOUTH_TOWER = { x: [-17.5, 3.6], z: [27, 33.8] } as const satisfies Plot;
export const NORTH_TOWER = { x: [-17, -5], z: [-44, -31.5] } as const satisfies Plot;
export const SOUTH_BODY = { x: [-20, 1.5], z: [27, 36] } as const satisfies Plot;
export const PAVILION = { x: [1.5, 9.8], z: [27, 39.5] } as const satisfies Plot;
export const PAVILION_HEIGHTS = { floor: 2.6, underside: 6.1, sill: 7.6, head: 10.5, top: 12.4 } as const;
export const PAVILION_GROUND: Plot = { x: [1.6, 8.9], z: [27, 38.6] };

const DRUM = { x: -22.8, z: 32.9, radius: 6, sides: 32 } as const;
export const DRUM_OUTLINE: readonly PlanPoint[] = Array.from({ length: DRUM.sides }, (_, index) => {
  const angle = (index / DRUM.sides) * 2 * Math.PI;
  return { x: DRUM.x + DRUM.radius * Math.cos(angle), z: DRUM.z + DRUM.radius * Math.sin(angle) };
});
export const NORTH_CURVE: readonly PlanPoint[] = [{ x: -5, z: -44.2 }, { x: 1.5, z: -44 }, { x: 6.8, z: -42.4 }, { x: 11.2, z: -39.4 }, { x: 14.4, z: -35.4 }, { x: 15.7, z: -31 }];
export const NORTH_CORNER: PlanPoint = { x: -5, z: -31 };
