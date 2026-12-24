import type { Plot } from "../../../src/architecture/facade";

export const FOOT = -17;
export const GRADE = -13.85;
export const LEVEL = { first: -12.15, second: -7.8, third: -0.3, top: 5.9 } as const;
export const SLAB = LEVEL.first - 0.5;
export const [WEST, EAST] = [-242.3, -205.9];
export const [WING_NORTH, NORTH, SOUTH, WALL_SOUTH] = [288.2, 295.2, 347.6, 353];
export const PLAIN = "ironspotBrick";
export const STUDDED = "studdedBrick";
export const FROSTED = { glass: "seaFrostedGlass", frameMaterial: "door" } as const;
export const CLEAR = { glass: "curtainGlass", frameMaterial: "door" } as const;
export const RAILING = 0.95;

export const UPPER: Plot = { x: [WEST, EAST], z: [NORTH, SOUTH] };
export const RECESS: Plot = { x: [-211, EAST], z: [333, SOUTH] };
export const BASE_WEST: Plot = { x: [WEST, RECESS.x[0]], z: [WING_NORTH, SOUTH] };
export const BASE_EAST: Plot = { x: [RECESS.x[0], EAST], z: [WING_NORTH, RECESS.z[0]] };
export const WING: Plot = { x: [WEST, EAST], z: [WING_NORTH, NORTH] };
export const WING_YARD: Plot = { x: [WEST + 0.4, -228.6], z: [WING_NORTH + 0.4, NORTH] };
export const EAST_TERRACE: Plot = { x: [-218, EAST], z: [310.2, 314.9] };
export const SOUTH_TERRACE: Plot = { x: [-232.5, -219.7], z: [333, SOUTH] };
export const STUDIO: Plot = { x: [-226, SOUTH_TERRACE.x[1]], z: [339.7, 344.2] };
export const COURT: Plot = { x: STUDIO.x, z: [SOUTH_TERRACE.z[0], STUDIO.z[0]] };
