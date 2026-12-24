import type { Plot } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const SITE = createTurnedSite({ center: { x: -859.1, z: -113.45 }, turn: -0.046 });
export const FOOT = 1;
export const GROUND = 7.05;

export const MAIN = { x: [-8.6, 8.6], z: [-9.1, 0] } as const satisfies Plot;
export const MAIN_EAVES = 14.4;
export const MAIN_PEAK = 20.3;
export const DORMERS = [-4.8, 0, 4.8];
export const CHIMNEYS = [-2.4, 2.4];
export const BAY_CENTERS = [-4.7, 4.7];

export type Wing = Readonly<{ plot: Plot; ridge: "x" | "z"; eaves: number; peak: number }>;
export const WEST_WING: Wing = { plot: { x: [-31.6, -20.1], z: [-46.8, 12.1] }, ridge: "z", eaves: 11, peak: 15.2 };
export const EAST_WING: Wing = { plot: { x: [20.4, 32.1], z: [-46.8, 11.7] }, ridge: "z", eaves: 11, peak: 15.2 };
export const WEST_ARM: Wing = { plot: { x: [-47.4, -26], z: [-29.5, -16.6] }, ridge: "x", eaves: 11.4, peak: 16.3 };
export const EAST_ARM: Wing = { plot: { x: [17, 48], z: [-29.7, -17] }, ridge: "x", eaves: 11.4, peak: 16.3 };
export const WEST_LINK: Wing = { plot: { x: [-20.4, -8.4], z: [-17, -9.2] }, ridge: "x", eaves: 10.8, peak: 13.1 };
export const EAST_LINK: Wing = { plot: { x: [8.4, 20.6], z: [-17, -8.9] }, ridge: "x", eaves: 10.8, peak: 13.1 };
export const PORCHES: readonly Plot[] = [{ x: [-16.8, -11.6], z: [-12, -7.6] }, { x: [12, 17.2], z: [-12, -7.4] }];

export type FlatBlock = Readonly<{ outline: readonly PlanPoint[]; top: number; sills: readonly number[] }>;
const boxed = ({ x: [west, east], z: [north, south] }: Plot): readonly PlanPoint[] => [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }];
export const FLAT_BLOCKS: readonly FlatBlock[] = [
  { outline: boxed({ x: [-7.4, 7.4], z: [-34.2, -9] }), top: 19, sills: [5.2, 8.6, 12, 15.4] },
  { outline: boxed({ x: [-6.9, 36.7], z: [-60, -46] }), top: 11.4, sills: [4.9, 8.3] },
  { outline: boxed({ x: [-6.9, 3], z: [-46.2, -34] }), top: 11.4, sills: [4.9, 8.3] },
  { outline: boxed({ x: [3, 20.6], z: [-46.2, -36] }), top: 8.4, sills: [4.9] },
  { outline: boxed({ x: [-20.4, -6.9], z: [-45, -37] }), top: 7.7, sills: [4.9] },
  { outline: [{ x: -33.3, z: -49.2 }, { x: -21.9, z: -55.9 }, { x: -15.1, z: -44.3 }, { x: -20.1, z: -44 }, { x: -31.6, z: -46.5 }], top: 8.5, sills: [4.9] },
];
export const CORNER_HOUSE = { outline: [{ x: -40.1, z: -59.1 }, { x: -26, z: -67.6 }, { x: -20, z: -57.2 }, { x: -33.5, z: -49 }], eaves: 9, peak: 13.6, sills: [2.8, 6] } as const;
