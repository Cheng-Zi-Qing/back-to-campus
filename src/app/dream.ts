import { valueAt } from "./keyframes";
import type { Key } from "./keyframes";

const CROWD: readonly Key[] = [[0, 1], [12.3, 1], [13.9, 0]];
const CHEER_VOLUME: readonly Key[] = [[0, 0], [1.2, 0.22], [4.2, 0.4], [8, 0.9], [11, 1], [12.4, 0.8], [14.6, 0]];
const CHEER_NEARNESS: readonly Key[] = [[0, 0], [3.8, 0.1], [8, 0.75], [11, 1], [12.4, 0.7], [14.4, 0]];

export type Cheer = Readonly<{ volume: number; nearness: number }>;

export const crowdAt = (seconds: number): number => valueAt(CROWD, seconds);
export const cheerAt = (seconds: number): Cheer => ({ volume: valueAt(CHEER_VOLUME, seconds), nearness: valueAt(CHEER_NEARNESS, seconds) });
