import type { Texture } from "three";
import { RepeatWrapping } from "three";
import { drawTexture } from "../../campus/canvasTextures";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import { LAWN_COLORS } from "../materials/catalog";
import type { Rgb } from "../materials/catalog";

const PIXELS = 1024;
const BLADES = 26000;
export const LAWN_TILE_METERS = 1.6;

export function createLawnTexture(random: Random): Texture {
  const texture = drawTexture(PIXELS, PIXELS, (context) => {
    context.fillStyle = css(LAWN_COLORS.shade);
    context.fillRect(0, 0, PIXELS, PIXELS);
    context.lineCap = "round";
    for (let blade = 0; blade < BLADES; blade++) {
      const [x, y, angle] = [random() * PIXELS, random() * PIXELS, random() * Math.PI * 2];
      const length = randomBetween(random, 14, 38);
      const depth = blade / BLADES;
      context.strokeStyle = css(random() < LAWN_COLORS.dryShare ? LAWN_COLORS.dry : blend(LAWN_COLORS.shade, random() < 0.4 ? LAWN_COLORS.sunlit : LAWN_COLORS.body, 0.3 + 0.7 * depth));
      context.lineWidth = randomBetween(random, 1.6, 3.4);
      for (const [shiftX, shiftY] of wraps(x, y)) {
        context.beginPath();
        context.moveTo(x + shiftX, y + shiftY);
        context.quadraticCurveTo(x + shiftX + Math.cos(angle) * length * 0.5, y + shiftY + Math.sin(angle) * length * 0.5, x + shiftX + Math.cos(angle + 0.4) * length, y + shiftY + Math.sin(angle + 0.4) * length);
        context.stroke();
      }
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 16;
  return texture;
}

const EDGE = 40;
const wraps = (x: number, y: number): readonly (readonly [number, number])[] => [
  [0, 0],
  ...(x < EDGE ? [[PIXELS, 0] as const] : []),
  ...(x > PIXELS - EDGE ? [[-PIXELS, 0] as const] : []),
  ...(y < EDGE ? [[0, PIXELS] as const] : []),
  ...(y > PIXELS - EDGE ? [[0, -PIXELS] as const] : []),
];
const css = ([red, green, blue]: Rgb): string => `rgb(${red} ${green} ${blue})`;
const blend = (from: Rgb, to: Rgb, share: number): Rgb => [mix(from[0], to[0], share), mix(from[1], to[1], share), mix(from[2], to[2], share)];
const mix = (from: number, to: number, share: number): number => Math.round(from + (to - from) * share);
