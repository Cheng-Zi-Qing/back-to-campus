import { evenly } from "../../../src/architecture/glazedWall";
import { mirrored } from "../../../src/architecture/sunScreens";
import type { ScreenedWindow } from "../../../src/architecture/sunScreens";

export const SOFFIT = -3.4;
export const ROOF = 13.5;
export const FLOOR_PITCH = 3.82;
const FIRST_SILL = -1.85;
const PANE = 1.05;
const FULL_SCREEN = FLOOR_PITCH - PANE;

type Span = readonly [from: number, to: number, screen?: number];
const onFloor = (floor: number, spans: readonly Span[]): readonly ScreenedWindow[] =>
  spans.map(([from, to, screen = FULL_SCREEN]) => ({ from, to, bottom: FIRST_SILL + floor * FLOOR_PITCH, height: PANE, screen }));

export const WEST_WING_SOUTH: readonly ScreenedWindow[] = [
  ...onFloor(3, [[2.1, 3.1], [4.1, 6.1], [7.1, 8.1]]),
  ...onFloor(2, [[4.1, 6.1], [7.1, 8.1]]),
  ...onFloor(1, [[4.1, 6.1]]),
  ...onFloor(0, [[4.1, 6.1], [7.1, 8.1]]),
  { from: 0.02, to: 1.05, bottom: 2.95, height: 2.65, screen: 7.8 },
  { from: 2.1, to: 3.1, bottom: -0.15, height: 1.95, screen: 5.6 },
].map(mirrored(45.1));

export const FLARED_BAY = { width: 1, sill: FIRST_SILL, pane: 1.5, screen: 2.6 } as const;
const FLARED_COLUMNS = evenly({ count: 18, start: 1.3, pitch: 1.98 });
const FLARED_PATTERN = ["111101110111101101", "101110111101110110", "111011101110111011", "110111011101101101"] as const;
export const FLARED_WINDOWS: readonly ScreenedWindow[] = FLARED_PATTERN.flatMap((row, floor) =>
  FLARED_COLUMNS.filter((_, column) => row[column] === "1").map((x) => ({ from: x - FLARED_BAY.width / 2, to: x + FLARED_BAY.width / 2, bottom: FLARED_BAY.sill + floor * FLOOR_PITCH, height: FLARED_BAY.pane, screen: FLARED_BAY.screen })));

export const WEST_WING_EAST: readonly ScreenedWindow[] = [
  { from: 0.02, to: 1.3, bottom: 2.95, height: 2.65, screen: 7.8 },
  { from: 3, to: 4.2, bottom: 1.9, height: 1.7, screen: 2 },
  { from: 5.7, to: 7, bottom: 7.6, height: 3.1, screen: 2.7 },
  { from: 5.7, to: 7, bottom: -0.1, height: 1.9, screen: 5.7 },
];

export const EAST_WING_SOUTH: readonly ScreenedWindow[] = [
  ...onFloor(3, [[0.2, 1.8], [2.9, 4.9], [5.95, 7.9], [9, 9.95], [11, 12.48]]),
  ...onFloor(2, [[0.9, 3.8, 1.5], [4.9, 5.9, 1.5], [6.95, 8.9], [9.95, 10.9, 1.5]]),
  ...onFloor(1, [[0.2, 2.8], [3.9, 4.9], [5.95, 7.9], [11, 12.48, 1.5]]),
  ...onFloor(0, [[0.2, 1.8, 2], [2.9, 4.9, 1.5], [5.95, 7.9], [9.95, 10.9, 1.5]]),
];

export const EAST_WING_EAST: readonly ScreenedWindow[] = [
  ...onFloor(3, [[0.02, 3.95], [9.6, 10.55]]),
  ...onFloor(2, [[3.1, 4], [9.65, 11.68, 1.6]]),
  ...onFloor(1, [[0.02, 1, 1.5], [3.1, 4], [8.6, 9.6, 1.6]]),
  ...onFloor(0, [[2.05, 4, 1.6], [8.6, 9.6]]),
  { from: 5.05, to: 6.5, bottom: -1.9, height: 8.6, screen: 6.7 },
];

const LAB_COLUMNS = evenly({ count: 10, start: 24.7, pitch: 2.17 });
const labSpans = (columns: readonly number[]): readonly Span[] => LAB_COLUMNS.filter((_, index) => columns.includes(index)).map((x) => [x - 0.54, x + 0.54]);
export const EAST_WING_NORTH: readonly ScreenedWindow[] = [
  ...onFloor(3, [[0.9, 2.6], [3.75, 4.5], [5.5, 8.2], [9.4, 11.1], [12.2, 14.1], [15.5, 17.2]]),
  ...onFloor(2, [[1.7, 2.6], [3.75, 5.5], [6.7, 8.2], [9.4, 11.1], [12.2, 14.1], [15.5, 17.2], [18.4, 19.3], [20.5, 21.4], ...labSpans([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])]),
  ...onFloor(1, [[0.9, 1.8], [2.8, 5.5], [6.7, 7.5], [8.4, 10.1], [11.1, 14.1], [15.5, 17.2], [18.4, 19.3], ...labSpans([0, 1, 2, 3, 5, 6, 7, 8, 9])]),
  ...onFloor(0, [[0.9, 1.8], [3.75, 5.5], [6.7, 7.5], [8.4, 11.1], [12.2, 14.1], [15.5, 17.2], ...labSpans([0, 2, 6, 8])]),
];
