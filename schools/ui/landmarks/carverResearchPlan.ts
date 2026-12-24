import type { Plot } from "../../../src/architecture/facade";
import { evenly } from "../../../src/architecture/glazedWall";
import type { LeaningWall } from "../../../src/architecture/leaningWall";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const SITE = createTurnedSite({ center: { x: -690, z: -197 }, turn: -0.05 });

export const FOOT = 1;
export const STREET = 3.05;
export const STONE_TOP = 29.2;
export const TOWER_TOP = 28.5;
export const SKIRT_TOP = 11.8;
export const FLOORS = evenly({ count: 4, start: 11.8, pitch: 4.22 });

export const STONE_OUTLINE: readonly PlanPoint[] = [
  { x: -40, z: -17 }, { x: -14, z: -17 }, { x: -14, z: -14.6 }, { x: 34, z: -14.6 }, { x: 34, z: 15.8 },
  { x: -13, z: 15.8 }, { x: -13, z: 13.5 }, { x: -38, z: 13.5 }, { x: -38, z: 8.3 }, { x: -40, z: 8.3 },
];
export const TOWER_OUTLINE: readonly PlanPoint[] = [{ x: 34, z: -12.8 }, { x: 45.6, z: -12.8 }, { x: 41.5, z: 10.7 }, { x: 34, z: 10.7 }];
export const SKIRT: LeaningWall = {
  foot: [{ x: -14, z: -14.7 }, { x: 46.4, z: -14.7 }, { x: 42.9, z: 7.5 }, { x: 41.5, z: 7.5 }],
  head: [{ x: -14, z: -15.8 }, { x: 48.6, z: -15.8 }, { x: 44.6, z: 7.5 }, { x: 41.5, z: 7.5 }],
  bottom: 3.2, top: SKIRT_TOP,
};
export const SKIRT_COPPER_FROM = 6.4;
export const SKIRT_INNER: readonly PlanPoint[] = [{ x: 45, z: -12.6 }, { x: 34, z: -12.6 }, { x: 34, z: -14.5 }, { x: -14, z: -14.5 }];

export const PENTHOUSES: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [-36, -8], z: [-9, 8] }, top: 33.4 }, { plot: { x: [-8, 30], z: [-11, 8.4] }, top: 33.7 }, { plot: { x: [18.5, 28.8], z: [8.4, 13.4] }, top: 33.7 },
];
export const STACKS = { spots: [-2, 4.5, 11, 17].flatMap((x) => [-3.5, 2.8].map((z) => ({ x, z }))), radius: 0.8, bottom: 33, top: 36.4 } as const;
