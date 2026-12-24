import type { Plot, Side } from "../../../src/architecture/facade";
import { evenly } from "../../../src/architecture/glazedWall";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const SITE = createTurnedSite({ center: { x: -797, z: -50 }, turn: 0.812 });
export const FOOT = 1;
export const GROUND = 7;
const MIRROR = 4;

export type End = Readonly<{ outward: Side; plot: (plot: Plot) => Plot; spot: (spot: PlanPoint) => PlanPoint; ring: (ring: readonly PlanPoint[]) => readonly PlanPoint[] }>;
const across = ({ x, z }: PlanPoint): PlanPoint => ({ x: MIRROR - x, z });
export const ENDS: readonly End[] = [
  { outward: "west", plot: (plot) => plot, spot: (spot) => spot, ring: (ring) => ring },
  { outward: "east", plot: ({ x: [west, east], z }) => ({ x: [MIRROR - east, MIRROR - west], z }), spot: across, ring: (ring) => ring.map(across).reverse() },
];

export const MAIN = { x: [-20.5, 24.5], z: [-21.3, 7.8] } as const satisfies Plot;
export const MAIN_TOP = 29.2;
export const PENTHOUSE = { x: [-12, 16], z: [-11.6, 7.6] } as const satisfies Plot;
export const PENTHOUSE_TOP = 34;
export const VAULT = { x: [-12, 16], z: [-15.6, -11.6] } as const satisfies Plot;
export const TOWER: Plot = { x: [-20.4, -12], z: [-16, 2] };
export const TOWER_TOP = 36;
export const END_BAY = { x: [-26.2, -20.5], z: [-8, 1.6] } as const satisfies Plot;
export const END_VAULT_TOP = 32.4;
export const STACKS = [-5, 1, 7.5].map((x): PlanPoint => ({ x, z: 0 }));
export const UPPER_TIER: readonly PlanPoint[] = [{ x: -33, z: -7.4 }, { x: -20.5, z: -7.4 }, { x: -20.5, z: 7.8 }, { x: -24.5, z: 7.8 }, { x: -33, z: 1.5 }];
export const UPPER_TIER_TOP = 20.7;
export const LOW_TIER: readonly PlanPoint[] = [
  { x: -39.5, z: -7.6 }, { x: -20.6, z: -7.6 }, { x: -20.6, z: 8 }, { x: -12.5, z: 8 }, { x: -12.5, z: 14.3 }, { x: 15.5, z: 14.3 }, { x: 15.5, z: 8 }, { x: 24.6, z: 8 }, { x: 24.6, z: -7.6 },
  { x: 43.5, z: -7.6 }, { x: 42.7, z: 8.4 }, { x: 31.1, z: 19.5 }, { x: 14.1, z: 19.4 }, { x: 1.1, z: 32 }, { x: -11.9, z: 18.9 }, { x: -28.7, z: 19 }, { x: -28.8, z: 10.9 }, { x: -39.4, z: 0.3 },
];
export const LOW_TIER_TOP = 16.2;

export const ATRIUM = { left: { x: -20.5, z: -13.6 }, right: { x: -26.6, z: -7.6 }, corner: { x: -20.5, z: -7.6 }, shoulder: 20.4, peak: 26.2 } as const;
export const SCREEN: Plot = { x: [-33, -26.6], z: [-8, -7.5] };
export const ARCADE = { x: [-20.5, 24.5], z: [-26, -21.3] } as const satisfies Plot;
export const ARCADE_TOP = 12.1;
export const ARCADE_PIERS = evenly({ count: 7, start: -14.8, pitch: 5.6 });
export const PAVILION = { x: [-27.2, -20.5], z: [-28.4, -21.8] } as const satisfies Plot;
export const PAVILION_TOP = 12;
export const PYRAMID_TOP = 14.4;
