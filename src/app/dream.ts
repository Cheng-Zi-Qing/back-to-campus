import { valueAt } from "./keyframes";
import type { Key } from "./keyframes";

const CROWD: readonly Key[] = [[0, 1], [7.8, 1], [8.7, 0]];
const CHEER_VOLUME: readonly Key[] = [[0, 0], [1.2, 0.22], [2.6, 0.4], [4.6, 0.9], [6.5, 1], [7.8, 0.8], [9.4, 0]];
const CHEER_NEARNESS: readonly Key[] = [[0, 0], [2.6, 0.1], [4.6, 0.75], [6.5, 1], [7.8, 0.7], [9.3, 0]];

export type Cheer = Readonly<{ volume: number; nearness: number }>;

export const crowdAt = (seconds: number): number => valueAt(CROWD, seconds);
export const cheerAt = (seconds: number): Cheer => ({ volume: valueAt(CHEER_VOLUME, seconds), nearness: valueAt(CHEER_NEARNESS, seconds) });
