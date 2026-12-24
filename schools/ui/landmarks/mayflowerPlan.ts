import type { Plot } from "../../../src/architecture/facade";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import type { Ring } from "../../../src/world/rings";

export const MAYFLOWER_ID = 103583271;
export const MAYFLOWER_SITE = createTurnedSite({ center: { x: 332.94, z: -1635.5 }, turn: -0.21904 });

export const LEVEL = { foot: -16, floor: -13.65, base: -10.3, storey: 2.86, storeys: 7, roof: 10.02 } as const;
export const WEST: Plot = { x: [0, 16], z: [-131.7, 0] };
export const WEST_SOUTH_END: Plot = { x: [6.2, 16], z: [0, 2.3] };
export const WEST_NORTH_END: Plot = { x: [6.7, 13.1], z: [-134.3, -131.7] };
export const LINK: Plot = { x: [16, 35], z: [-101.7, -86] };
export const EAST: Plot = { x: [35, 51], z: [-132.2, -91.4] };
export const EAST_SOUTH_END: Plot = { x: [35, 46.8], z: [-91.4, -86] };
export const EAST_NORTH_END: Plot = { x: [41.3, 47.1], z: [-134.5, -132.2] };
export const COURT: Plot = { x: [16, 35], z: [-131.9, -101.7] };
export const STORE: Plot = { x: [16, 22], z: [-81, -59.5] };
export const PENTHOUSE: Plot = { x: [8.2, 16.8], z: [-101, -84.5] };
export const TERRACE_WALLS: readonly Plot[] = [
  { x: [-5.8, -5.5], z: [-86, -15] },
  { x: [-7.2, -6.8], z: [-138.4, -104.5] },
  { x: [-6.8, 5], z: [-138.4, -138] },
];

const ringOf = (plot: Plot): Ring => cornersOf(plot).map(({ x, z }) => [x, z] as const);
export const mayflowerWalls: readonly Ring[] = [WEST, WEST_SOUTH_END, WEST_NORTH_END, LINK, EAST, EAST_SOUTH_END, EAST_NORTH_END, COURT, STORE, ...TERRACE_WALLS].map((plot) => MAYFLOWER_SITE.ringAt(ringOf(plot)));
