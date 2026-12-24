import { NoColorSpace, RepeatWrapping } from "three";
import type { Texture } from "three";
import { drawTexture } from "../campus/canvasTextures";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { SurfaceTextures } from "./stoneTextures";

export type RubbleStone = Readonly<{ x: number; y: number; width: number; height: number; light: number; hue: number; lean: readonly number[] }>;
export const RUBBLE_TILE_METERS = 3.2;
const COURSES = 11;
const STONES = { least: 5, most: 9 } as const;
const SPLIT_SHARE = 0.28;
const PIXELS = 1024;
const JOINT = 5;

function sharesOf(random: Random, count: number, least: number): readonly number[] {
  const weights = Array.from({ length: count }, () => randomBetween(random, least, 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

const startsOf = (shares: readonly number[]): readonly number[] => shares.map((_, index) => shares.slice(0, index).reduce((sum, share) => sum + share, 0));

export function layRubble(random: Random): readonly RubbleStone[] {
  const courses = sharesOf(random, COURSES, 0.5);
  return startsOf(courses).flatMap((y, course) => {
    const height = courses[course] ?? 0;
    const shift = random();
    const widths = sharesOf(random, Math.floor(randomBetween(random, STONES.least, STONES.most)), 0.35);
    return startsOf(widths).flatMap((start, index) => {
      const stone = { x: (start + shift) % 1, width: widths[index] ?? 0 };
      const cut = random() < SPLIT_SHARE ? randomBetween(random, 0.35, 0.65) : 1;
      const layers = cut === 1 ? [[0, 1]] : [[0, cut], [cut, 1]];
      return layers.map(([from = 0, to = 1]): RubbleStone => ({
        ...stone, y: y + from * height, height: (to - from) * height,
        light: randomBetween(random, 78, 95), hue: randomBetween(random, 30, 44), lean: Array.from({ length: 8 }, () => randomBetween(random, -1, 1)),
      }));
    });
  });
}

const CORNERS = [[0, 0.13], [0.06, 0], [0.93, 0], [1, 0.16], [1, 0.88], [0.95, 1], [0.05, 1], [0, 0.86]] as const;

function traceStone(context: CanvasRenderingContext2D, { x, y, width, height, lean }: RubbleStone, aside: number): void {
  const [left, top, wide, high] = [(x + aside) * PIXELS + JOINT / 2, y * PIXELS + JOINT / 2, width * PIXELS - JOINT, height * PIXELS - JOINT];
  const spots = CORNERS.map(([along, down], index) => {
    const wobble = (lean[index] ?? 0) * JOINT * 0.7;
    return [left + along * wide + (along === 0 || along === 1 ? wobble : 0), top + down * high + (down === 0 || down === 1 ? wobble : 0)] as const;
  });
  context.beginPath();
  spots.forEach(([spotX, spotY]) => context.lineTo(spotX, spotY));
  context.closePath();
  context.fill();
}

type Shade = (stone: RubbleStone) => string;
function paintStones(context: CanvasRenderingContext2D, stones: readonly RubbleStone[], { joint, shadeOf }: Readonly<{ joint: string; shadeOf: Shade }>): void {
  context.fillStyle = joint;
  context.fillRect(0, 0, PIXELS, PIXELS);
  for (const stone of stones) {
    context.fillStyle = shadeOf(stone);
    for (const aside of stone.x + stone.width > 1 ? [0, -1] : [0]) traceStone(context, stone, aside);
  }
}

function speckle(context: CanvasRenderingContext2D, random: Random): void {
  for (let speck = 0; speck < 26000; speck++) {
    context.fillStyle = random() < 0.6 ? "rgba(60, 45, 28, 0.12)" : "rgba(255, 250, 236, 0.14)";
    context.fillRect(random() * PIXELS, random() * PIXELS, randomBetween(random, 1, 5), randomBetween(random, 1, 3));
  }
}

function tiled(texture: Texture): void {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / RUBBLE_TILE_METERS);
  texture.anisotropy = 16;
}

export function createRubbleTextures(random: Random): SurfaceTextures {
  const stones = layRubble(random);
  const color = drawTexture(PIXELS, PIXELS, (context) => {
    paintStones(context, stones, { joint: "hsl(36 12% 66%)", shadeOf: ({ hue, light }) => `hsl(${hue} 14% ${light}%)` });
    speckle(context, random);
  });
  const relief = drawTexture(PIXELS, PIXELS, (context) => {
    paintStones(context, stones, { joint: "#4a4a4a", shadeOf: ({ light }) => `hsl(0 0% ${light - 24}%)` });
    speckle(context, random);
  });
  relief.colorSpace = NoColorSpace;
  for (const texture of [color, relief]) tiled(texture);
  return { color, relief };
}
