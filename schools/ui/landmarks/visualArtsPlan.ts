import { DEEP } from "../../../src/architecture/facade";
import type { FacadeMaterial } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Level, LevelWindow, Run } from "../../../src/architecture/shiftedLevels";

const SOUTH_CORNER = { x: -454.56, z: -499.62 } as const;
const ALONG_FRONT = { x: 0.7268, z: -0.6868 } as const;
const UP_THE_HILL = { x: -0.7031, z: -0.7111 } as const;
const WIDTH = 55.5;
const LENGTH = 62.5;

export const COURT = "paleChannelGlass";
export const SCREEN = "perforatedSteel";
export const ZINC = "zincPanel";
export const ENTRY = "curtainGlass";
export const HEIGHTS = { ground: -7.6, second: -1.7, third: 2.4, roof: 8.3 } as const;
type Spot = readonly [across: number, uphill: number];

export const placed = ([across, uphill]: Spot): PlanPoint => ({
  x: SOUTH_CORNER.x + ALONG_FRONT.x * across + UP_THE_HILL.x * uphill,
  z: SOUTH_CORNER.z + ALONG_FRONT.z * across + UP_THE_HILL.z * uphill,
});

type Drawn = readonly [wall: FacadeMaterial, points: readonly Spot[], bend?: number];
const drawn = ([wall, points, bend = 0]: Drawn): Run => ({ wall, points: points.map(placed), bend });
const levelOf = (bottom: number, top: number, walls: readonly Drawn[]): Level => ({ bottom, top, runs: walls.map(drawn) });

const FIRST = levelOf(DEEP, HEIGHTS.ground, [
  [SCREEN, [[37.9, 0], [23.2, 0]]],
  [COURT, [[23.2, 0]]],
  [ENTRY, [[21.6, 6.3]]],
  [COURT, [[16.3, 6.3]]],
  [SCREEN, [[16, 0], [10.4, 0.1], [3.7, 2.5]]],
  [COURT, [[3.7, 15]]],
  [ENTRY, [[6.9, 17.5]]],
  [SCREEN, [[2.3, 22.6], [2.3, 37.4], [0, 37.4]]],
  [ZINC, [[0, LENGTH], [WIDTH, LENGTH]]],
  [COURT, [[WIDTH, 46.5]]],
  [ENTRY, [[49.2, 44]]],
  [COURT, [[48.5, 38.2]]],
  [ZINC, [[WIDTH, 38.2]]],
  [SCREEN, [[WIDTH, 3.9]]],
]);

const SECOND = levelOf(HEIGHTS.ground, HEIGHTS.second, [
  [SCREEN, [[WIDTH, 0]]],
  [COURT, [[17.2, 0], [17.2, 6.3], [13.5, 6.3]], 2.5],
  [SCREEN, [[11.2, 0], [0, 0]]],
  [COURT, [[0, 12], [7.6, 17.5], [7.6, 21.5]], 2],
  [SCREEN, [[2.3, 22.6]]],
  [COURT, [[2.3, 37.4], [8.3, 38], [8.3, 44.7]], 1.5],
  [SCREEN, [[2.3, 44.7]]],
  [ZINC, [[2.3, 60.3], [6.7, 60.3], [6.7, LENGTH]]],
  [COURT, [[23.4, LENGTH], [29.5, 51], [41.7, 51]], 3],
  [ZINC, [[41.7, LENGTH], [WIDTH, LENGTH]]],
  [COURT, [[WIDTH, 46.5], [49, 44], [48, 38.2]], 2.2],
  [ZINC, [[WIDTH, 38.2]]],
  [COURT, [[WIDTH, 21.3], [47.3, 17.6], [48.5, 11.8]], 2.5],
  [ZINC, [[WIDTH, 10.6]]],
]);

const THIRD = levelOf(HEIGHTS.second, HEIGHTS.third, [
  [SCREEN, [[WIDTH, 3.1], [40.8, 0.4]]],
  [COURT, [[17.1, 4.2], [17.1, 8.8], [11.5, 8.8]], 3],
  [SCREEN, [[8, 0], [2.2, 0], [0, 6.8]]],
  [COURT, [[0, 12.1], [6.8, 16.2], [6.5, 22.3]], 2],
  [SCREEN, [[0, 22.3]]],
  [COURT, [[0, 37.1], [6.8, 37.2], [5.8, 44.5]], 2],
  [SCREEN, [[0, 44.5]]],
  [ZINC, [[0, LENGTH]]],
  [COURT, [[22.3, LENGTH], [22.3, 53.4], [32.5, 50.8]], 4],
  [ZINC, [[35.9, LENGTH], [WIDTH, LENGTH]]],
  [COURT, [[WIDTH, 43.1], [42.8, 42.9], [42.4, 37]], 3],
  [ZINC, [[WIDTH, 31.3]]],
  [COURT, [[WIDTH, 18.2], [49.3, 15.4], [49.3, 10.9]], 2],
  [ZINC, [[WIDTH, 10.5]]],
]);

const FOURTH = levelOf(HEIGHTS.third, HEIGHTS.roof, [
  [SCREEN, [[WIDTH, 0]]],
  [COURT, [[40.6, 0], [40.4, 2.9], [35.3, 2.9]], 1.5],
  [SCREEN, [[35, 0]]],
  [COURT, [[21.4, 0], [21.4, 10.4], [10.3, 10.4]], 2.2],
  [SCREEN, [[10, 0], [0, 0]]],
  [COURT, [[0, 14.6], [7.3, 14.6], [7.3, 22.2]], 2.5],
  [SCREEN, [[0, 22.2]]],
  [COURT, [[0, 33.5], [8.5, 35.6], [8.5, 47.7]], 2.5],
  [SCREEN, [[0, 47.7]]],
  [ZINC, [[0, LENGTH]]],
  [COURT, [[19.5, LENGTH], [19.5, 50], [32.2, 50.6]], 4],
  [ZINC, [[32.2, LENGTH], [WIDTH, LENGTH]]],
  [COURT, [[WIDTH, 42.9], [40.2, 42.9], [40.2, 33.3]], 3],
  [ZINC, [[WIDTH, 27.2]]],
  [COURT, [[WIDTH, 18], [44.7, 18], [44.7, 10.4]], 3],
  [ZINC, [[WIDTH, 6]]],
]);

export const LEVELS = [FIRST, SECOND, THIRD, FOURTH] as const;

type Hole = readonly [level: number, along: number, sill: number, width: number, height: number];
const onFront = ([level, along, sill, width, height]: Hole): LevelWindow => ({ level, at: placed([along, 0]), sill, width, height, isVeiled: true });
const onStreet = ([level, along, sill, width, height]: Hole): LevelWindow => ({ level, at: placed([WIDTH, along]), sill, width, height, isVeiled: false });
const onRavine = ([level, along, sill, width, height]: Hole): LevelWindow => ({ level, at: placed([0, along]), sill, width, height, isVeiled: true });

const FRONT: readonly Hole[] = [
  [3, 27.6, 4.5, 2.6, 2.6], [3, 22.8, 5.7, 1.4, 1.4], [3, 30.6, 3.1, 1.2, 1.4], [3, 33, 3.2, 1.5, 1.8], [3, 44, 4.6, 2.4, 2.6], [3, 49, 3.3, 1.8, 2.2], [3, 53, 3.8, 1.6, 2.6],
  [2, 4.2, -0.9, 2.4, 2.5], [2, 19.2, -0.8, 1, 1.1], [2, 21.6, 0.3, 0.9, 1], [2, 23.4, -0.6, 1, 1.1], [2, 26.4, 0.2, 1, 1.1], [2, 28.8, -0.9, 1.4, 1], [2, 32, 0.2, 0.9, 1], [2, 36.2, -0.7, 1.4, 1.3],
  [0, 28.7, -11, 2.5, 2.4], [0, 32.8, -12.4, 1.1, 1.3], [0, 40.8, -11, 1.3, 1.5], [0, 44, -10.6, 1.4, 1.3], [0, 46.6, -11.2, 1.8, 1.8], [0, 49.8, -10.4, 1.2, 1.4], [0, 47.8, -12.4, 0.8, 0.8], [0, 52.4, -12, 1.2, 1.2],
];
const RAVINE: readonly Hole[] = [[2, 8.8, -0.7, 2, 2.2], [2, 28, -0.6, 2, 2.2], [2, 33, 0, 1, 1.1], [2, 52, -0.6, 2, 2.2], [3, 27, 4, 2.2, 2.4], [3, 55, 4, 2.2, 2.4], [1, 29, -5.6, 1.8, 2]];
const STREET: readonly Hole[] = [
  [0, 5.2, -12.2, 1.3, 2.7], [0, 7, -10, 1, 1.7], [0, 7.2, -11.9, 0.8, 0.9], [0, 9.8, -11.7, 2.2, 3], [0, 12.9, -11.2, 0.9, 1.2], [0, 16.6, -11.2, 2.7, 3.2], [0, 20.4, -10.3, 1.3, 1.4], [0, 27, -10.2, 2.2, 2.1],
  [1, 1.6, -5.4, 1.1, 1.7], [1, 3.6, -5.9, 0.8, 0.9], [1, 22.8, -5.6, 1.1, 1.1], [1, 25.8, -6.7, 2.6, 3], [1, 29, -6.9, 1.1, 1.2], [1, 33.6, -6.2, 3, 3.3], [1, 49.2, -6, 1.8, 1.9], [1, 54, -6.3, 2.7, 2.9], [1, 59.4, -5.9, 1.5, 1.6],
  [2, 5, -1.3, 1.5, 3], [2, 7.6, -0.4, 0.8, 1.1], [2, 21, -1.2, 2.5, 3], [2, 25.2, 0, 1.1, 1.2], [2, 45, 0.3, 1.1, 1.2], [2, 49.3, -0.9, 1.7, 1.9], [2, 53.8, -1.3, 1.6, 1.7], [2, 58.6, -0.6, 1.4, 1.6],
  [3, 2.2, 3.4, 1.2, 1.8], [3, 21.2, 4.9, 1.6, 1.9], [3, 46.8, 4.6, 1.8, 2], [3, 51, 4.2, 2.6, 3], [3, 55, 3.6, 0.9, 1], [3, 59.4, 3.7, 1.4, 1.6],
];
const GALLERY_WINDOW: LevelWindow = { level: 0, at: placed([6.2, 0.5]), sill: -12.9, width: 2.4, height: 5, isVeiled: false };

export const WINDOWS: readonly LevelWindow[] = [...FRONT.map(onFront), ...RAVINE.map(onRavine), ...STREET.map(onStreet), GALLERY_WINDOW];
