import { createSeededRandom, randomBetween } from "../random";
import type { Random } from "../random";

export const STONE_PIXELS = 2048;
const JOINT_RELIEF = "#3a3a3a";

export type Block = Readonly<{ x: number; y: number; width: number; height: number; hue: number; light: number; saturation: number; relief: number }>;
export type StonePaint = Readonly<{ blocks: readonly Block[]; seed: number; mortar: string; jointRelief?: string; mortarPixels: number; bedPixels?: number; grain: number; blotches: number; size?: number }>;
type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Sheets = Readonly<{ color: Brush; relief: Brush }>;

export function paintStone({ color, relief }: Sheets, { blocks, seed, mortar, jointRelief = JOINT_RELIEF, mortarPixels, bedPixels = mortarPixels, grain, blotches, size = STONE_PIXELS }: StonePaint): void {
  const random = createSeededRandom(seed);
  color.fillStyle = mortar;
  color.fillRect(0, 0, size, size);
  relief.fillStyle = jointRelief;
  relief.fillRect(0, 0, size, size);
  for (const block of blocks) {
    for (const x of block.x + block.width > size ? [block.x, block.x - size] : [block.x]) {
      const rect = [x + mortarPixels, block.y + bedPixels, block.width - 2 * mortarPixels, block.height - 2 * bedPixels] as const;
      color.fillStyle = `hsl(${block.hue} ${block.saturation}% ${block.light}%)`;
      color.fillRect(...rect);
      relief.fillStyle = `rgb(${block.relief} ${block.relief} ${block.relief})`;
      relief.fillRect(...rect);
    }
  }
  for (let index = 0; index < blotches; index++) weatherStain(color, random, size);
  for (let index = 0; index < grain; index++) {
    const dark = random() < 0.55;
    const [x, y, speck] = [random() * size, random() * size, randomBetween(random, 1, 3.4)];
    color.fillStyle = dark ? "rgba(70, 52, 34, 0.10)" : "rgba(255, 248, 230, 0.12)";
    color.fillRect(x, y, speck * 1.6, speck);
    relief.fillStyle = dark ? "rgba(0, 0, 0, 0.16)" : "rgba(255, 255, 255, 0.12)";
    relief.fillRect(x, y, speck * 1.6, speck);
  }
}

function weatherStain(context: Brush, random: Random, size: number): void {
  const [x, y, radius] = [random() * size, random() * size, randomBetween(random, 30, 190)];
  const stain = context.createRadialGradient(x, y, 0, x, y, radius);
  const tone = random() < 0.6 ? "96, 74, 50" : "255, 246, 226";
  stain.addColorStop(0, `rgba(${tone}, 0.085)`);
  stain.addColorStop(1, `rgba(${tone}, 0)`);
  context.fillStyle = stain;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
