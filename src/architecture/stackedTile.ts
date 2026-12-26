import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Block } from "./paintStone";
import { stoneSoon } from "./stonePainter";
import { seedFrom } from "./stoneTextures";
import type { SurfaceTextures } from "./stoneTextures";

export type StackedTile = Readonly<{ hue: number; saturation: number; light: readonly [number, number]; joint: string; tileMeters: number }>;
const ACROSS = 20;
const SIZE = 2048;
const FLAT = [146, 154] as const;

export const stackedTileMeters = ({ tileMeters }: StackedTile): number => tileMeters * ACROSS;

export function stackedTiles(random: Random, { hue, saturation, light }: StackedTile): readonly Block[] {
  const size = SIZE / ACROSS;
  return Array.from({ length: ACROSS * ACROSS }, (_, index) => ({
    x: (index % ACROSS) * size, y: Math.floor(index / ACROSS) * size, width: size, height: size, hue, saturation,
    light: randomBetween(random, light[0], light[1]), relief: randomBetween(random, FLAT[0], FLAT[1]),
  }));
}

export const createStackedTileTextures = (random: Random, tile: StackedTile): SurfaceTextures =>
  stoneSoon({ blocks: stackedTiles(random, tile), seed: seedFrom(random), mortar: tile.joint, mortarPixels: 4, grain: 0, blotches: 40 });
