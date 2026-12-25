import type { Plot } from "../../../src/architecture/facade";
import type { PierStrip } from "../../../src/architecture/pierWall";
import type { PlanPoint } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";

export const SITE = createTurnedSite({ center: { x: -1144.9, z: 131.47 }, turn: 0.41795 });

export const LEVEL = { foot: 0.2, brick: 15.2, top: 16.25, roof: 15.4, lobby: 4.65, plinth: 5 } as const;
type Window = readonly [sill: number, head: number];
const TOP_WINDOW: Window = [12.9, 14.45];
const UPPER_WINDOW: Window = [9.25, 10.85];
const LOWER_WINDOW: Window = [5.7, 7.2];
const CELLAR_WINDOW: Window = [2.6, 3.8];
const STAIR_WINDOWS: readonly Window[] = [[8.1, 9.8], [12, 13.5]];
const STRIP = 0.68;
const BAY = 2.2307;
const BAYS = 28;

const at = (x: number, z: number): PlanPoint => ({ x, z });
export const ENTRANCE = { z: [-33.3, -27.7], depth: 1.5, head: 7.55, doors: [-32.1, -28.5] } as const;
export const OUTLINE: readonly PlanPoint[] = [
  at(0, -62.46), at(2.2, -62.46), at(2.2, -65.6), at(15.4, -65.6), at(15.4, -62.5), at(17.5, -62.5), at(17.5, -41.95),
  at(33.45, -41.95), at(33.45, -38.2), at(37, -38.2), at(37, -24.95), at(33.5, -24.95), at(33.5, -20.6), at(17.5, -20.6),
  at(17.5, 0.3), at(15.5, 0.3), at(15.5, 2.83), at(2.15, 2.83), at(2.15, 0), at(0, 0),
];
const WALL = { recessNorth: 0, north: 2, returnNorth: 4, eastNorth: 5, wingNorth: 6, wingRecess: 8, wingEast: 9, wingSouth: 12, eastSouth: 13, returnSouth: 14, south: 16, west: 19 } as const;
export const WEST_WALL = WALL.west;
export const WING_EAST_WALL = WALL.wingEast;
export const SOUTH_WALL = WALL.south;

type PlacedStrip = Readonly<{ along: number; width: number; bottom: number; windows: readonly Window[] }>;
const bayCenters = (from: number, to: number): readonly number[] => Array.from({ length: BAYS }, (_, bay) => -(bay + 0.5) * BAY).filter((z) => z < -from && z > -to);
const strip = (along: number, bottom: number, windows: readonly Window[], width = STRIP): PlacedStrip => ({ along, width, bottom, windows });
const wingCenters = (first: number): readonly number[] => Array.from({ length: 6 }, (_, index) => first + index * BAY);

const CANOPY_TOP = 8.25;
const westStrip = (z: number): PlacedStrip => {
  if (z > ENTRANCE.z[0] && z < ENTRANCE.z[1]) return strip(z, CANOPY_TOP, [UPPER_WINDOW]);
  return strip(z, z < -36 ? LEVEL.plinth : 4.2, [LOWER_WINDOW, UPPER_WINDOW]);
};
export const VESTIBULE: Plot & Readonly<{ slab: readonly [number, number] }> = { x: [17.5, 20], z: [-46.7, -41.95], slab: [7.5, 8.2] };
const northEastStrip = (z: number): PlacedStrip => (z > VESTIBULE.z[0] ? strip(z, VESTIBULE.slab[1], [UPPER_WINDOW]) : strip(z, LEVEL.plinth, [LOWER_WINDOW, UPPER_WINDOW]));

export const westStrips = bayCenters(0, 62.46).map(westStrip);

const STRIPS: Readonly<Record<number, readonly PlacedStrip[]>> = {
  [WALL.recessNorth]: [strip(1.7, LEVEL.plinth, [])],
  [WALL.north]: [strip(9, 1.4, [CELLAR_WINDOW, LOWER_WINDOW, UPPER_WINDOW, TOP_WINDOW], 0.9)],
  [WALL.returnNorth]: [strip(15.95, 5.3, STAIR_WINDOWS, 0.95)],
  [WALL.eastNorth]: bayCenters(41.95, 62.5).map(northEastStrip),
  [WALL.wingNorth]: wingCenters(19.1).map((x) => strip(x, 4.2, [UPPER_WINDOW])),
  [WALL.wingRecess]: [strip(34, 4.2, [])],
  [WALL.wingEast]: [strip(-31.57, 11, [[13, 14.4]], 1.7)],
  [WALL.wingSouth]: wingCenters(18.4).map((x) => strip(x, 7.8, [UPPER_WINDOW, TOP_WINDOW])),
  [WALL.eastSouth]: bayCenters(0, 20.6).map((z) => strip(z, 7.8, [UPPER_WINDOW])),
  [WALL.returnSouth]: [strip(16.05, 7.8, STAIR_WINDOWS, 0.95)],
  [WALL.south]: [strip(8.65, 10.5, [[11.57, 13.85]], 0.95)],
};

export function stripsOf(wall: number, end: PlanPoint, runsAlongX: boolean): readonly PierStrip[] {
  return (STRIPS[wall] ?? []).map(({ along, ...rest }) => ({ ...rest, x: Math.abs((runsAlongX ? end.x : end.z) - along) }));
}
