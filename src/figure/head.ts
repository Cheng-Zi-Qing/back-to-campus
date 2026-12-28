import { SKULL } from "./skeleton";

export type Level = readonly [y: number, front: number, back: number, wide: number];

export const LEVELS: readonly Level[] = SKULL.levels.map(([y = 0, front = 0, back = 0, wide = 0]) => [y + SKULL.up, front, back, wide]);
