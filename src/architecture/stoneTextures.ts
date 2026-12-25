import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three";
import { requirePresent } from "../invariant";
import { randomBetween } from "../random";
import type { Random } from "../random";

const SIZE = 2048;
export const ASHLAR_TILE_METERS = 5.6;
export const SMOOTH_TILE_METERS = 6;
export const WHOLE_TILE_METERS = 3;
export const ROOF_TILE_METERS = 4;

export type SurfaceTextures = Readonly<{ color: CanvasTexture; relief: CanvasTexture }>;
type Block = Readonly<{ x: number; y: number; width: number; height: number; hue: number; light: number; saturation: number; relief: number }>;

export function createAshlarTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.2, maxHeight: 0.36, minWidth: 0.42, maxWidth: 0.95, tileMeters: ASHLAR_TILE_METERS });
  return paintSurface({ blocks, random, mortar: "#7d705a", mortarPixels: 1.8, grain: 90000, blotches: 260 });
}

export function createWeatheredAshlarTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.2, maxHeight: 0.36, minWidth: 0.36, maxWidth: 0.85, tileMeters: ASHLAR_TILE_METERS })
    .map((block) => ({ ...block, ...weatheredTone(random, block) }));
  return paintSurface({ blocks, random, mortar: "#8a7f70", mortarPixels: 1.6, grain: 110000, blotches: 320 });
}

function weatheredTone(random: Random, { x, y }: Pick<Block, "x" | "y">): Tone {
  const turns = (Math.PI * 2) / SIZE;
  const patch = Math.sin(x * turns + 1.3) * Math.sin(y * turns * 2 + 0.4);
  const roll = random();
  if (roll < 0.03 + 0.3 * Math.max(0, patch) ** 2) return { hue: randomBetween(random, 29, 33), saturation: randomBetween(random, 15, 20), light: randomBetween(random, 45, 51) };
  if (roll < 0.35) return { hue: randomBetween(random, 32, 36), saturation: randomBetween(random, 12, 16), light: randomBetween(random, 56, 60) };
  return { hue: randomBetween(random, 33, 38), saturation: randomBetween(random, 10, 14), light: randomBetween(random, 59.5, 64) };
}

export function createSmoothStoneTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.52, maxHeight: 0.62, minWidth: 1.2, maxWidth: 1.9, tileMeters: SMOOTH_TILE_METERS })
    .map((block) => ({ ...block, hue: 39, saturation: 21, light: 72 + (block.light - 70) * 0.25, relief: 150 }));
  return paintSurface({ blocks, random, mortar: "#a99d88", mortarPixels: 1.4, grain: 70000, blotches: 200 });
}

export function createPaleStoneTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.5, maxHeight: 0.62, minWidth: 0.9, maxWidth: 1.9, tileMeters: SMOOTH_TILE_METERS })
    .map((block) => paleBlock(random, block));
  return paintSurface({ blocks, random, mortar: "#a39c8e", mortarPixels: 1.1, grain: 70000, blotches: 70 });
}

export function createWholeStoneTextures(random: Random): SurfaceTextures {
  const size = SIZE / 2;
  const block = { x: 0, y: 0, width: size, height: size, hue: 40, saturation: 12, light: 72.5, relief: 158 };
  return paintSurface({ blocks: [block], random, mortar: "#a39c8e", mortarPixels: 0, grain: 17500, blotches: 65, size });
}

export const SHINGLE_TILE_METERS = 9;
export const PLANK_TILE_METERS = 4;

export function createShingleTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.5, maxHeight: 0.52, minWidth: 1.6, maxWidth: 4.2, tileMeters: SHINGLE_TILE_METERS });
  const steel = blocks.map((block) => ({ ...block, hue: 210, saturation: 4, light: randomBetween(random, 80, 83) }));
  return paintSurface({ blocks: steel, random, mortar: "#8f9396", mortarPixels: 0.6, bedPixels: 1, grain: 0, blotches: 0 });
}

export const GLASS_BLOCK_TILE_METERS = 2;

export function createGlassBlockTextures(random: Random): SurfaceTextures {
  const side = { minHeight: 0.2, maxHeight: 0.2, minWidth: 0.2, maxWidth: 0.2, tileMeters: GLASS_BLOCK_TILE_METERS };
  const blocks = layBlocks(() => 0, side).map((block) => ({ ...block, hue: randomBetween(random, 150, 164), saturation: 11, light: randomBetween(random, 57, 63), relief: randomBetween(random, 140, 170) }));
  return paintSurface({ blocks, random, mortar: "#c9d0c6", mortarPixels: 3, bedPixels: 3, grain: 0, blotches: 40 });
}

export function createPlankTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.14, maxHeight: 0.15, minWidth: 1.4, maxWidth: 3.4, tileMeters: PLANK_TILE_METERS });
  const boards = blocks.map((block) => ({ ...block, hue: randomBetween(random, 25, 31), saturation: 44, light: randomBetween(random, 42, 54) }));
  return paintSurface({ blocks: boards, random, mortar: "#4a2c16", mortarPixels: 0.5, bedPixels: 2, grain: 9000, blotches: 60 });
}

export function createBandedStoneTextures(random: Random): SurfaceTextures {
  const blocks = layBlocks(random, { minHeight: 0.428, maxHeight: 0.43, minWidth: 1.1, maxWidth: 1.9, tileMeters: SMOOTH_TILE_METERS })
    .map((block) => paleBlock(random, block));
  return paintSurface({ blocks, random, mortar: "#8b8474", mortarPixels: 0.7, bedPixels: 5, grain: 70000, blotches: 260 });
}

const paleBlock = (random: Random, block: Block): Block => ({
  ...block,
  hue: randomBetween(random, 36, 44),
  saturation: randomBetween(random, 9, 15),
  light: randomBetween(random, 69, 76),
  relief: randomBetween(random, 150, 166),
});

export const IRONSPOT_TILE_METERS = 2.4;
const FLEMISH = { size: 1024, courses: 36, pairs: 8, headerShare: 1 / 3 } as const;

export function createIronspotTextures(random: Random, { isStudded }: Readonly<{ isStudded: boolean }>): SurfaceTextures {
  const { size, courses, pairs, headerShare } = FLEMISH;
  const [high, wide] = [size / courses, size / pairs];
  const blocks = Array.from({ length: courses * pairs }, (_, index) => {
    const [course, pair] = [Math.floor(index / pairs), index % pairs];
    const start = (pair + (course % 2) / 2) * wide;
    const brick = { y: course * high, height: high, hue: randomBetween(random, 205, 220), saturation: randomBetween(random, 3, 6), light: randomBetween(random, 38, 46), relief: randomBetween(random, 110, 130) };
    const header = isStudded ? { ...brick, light: brick.light + 11, relief: 245 } : brick;
    const stretcher = isStudded ? { ...brick, light: brick.light - 7 } : { ...brick, light: randomBetween(random, 38, 46) };
    return [{ ...header, x: start, width: wide * headerShare }, { ...stretcher, x: (start + wide * headerShare) % size, width: wide * (1 - headerShare) }];
  }).flat();
  return paintSurface({ blocks, random, mortar: "#26272b", mortarPixels: 1.2, grain: 0, blotches: 0, size });
}

export const METAL_PANEL_TILE_METERS = 8;
type Tone = Readonly<{ hue: number; saturation: number; light: number }>;
type MetalPanel = Readonly<{ hue: number; saturation: number; light: readonly [number, number]; joint: string; perforated: boolean; rowMeters?: number; lengths?: readonly [number, number]; relief?: readonly [number, number]; palette?: readonly Tone[] }>;
export const PERFORATED_STEEL: MetalPanel = { hue: 215, saturation: 5, light: [59, 62], joint: "#b9bdc1", perforated: true };
export const ZINC_PANEL: MetalPanel = { hue: 190, saturation: 5, light: [50, 54], joint: "#53585a", perforated: false };

export const SAND_PANEL: MetalPanel = { hue: 38, saturation: 31, light: [65, 70], joint: "#8f8067", perforated: false, rowMeters: 0.4, relief: [110, 210] };
export const SLATE_PANEL: MetalPanel = { hue: 215, saturation: 7, light: [27, 33], joint: "#1f2327", perforated: false, rowMeters: 0.4, relief: [120, 190] };
export const CHARCOAL_TILE: MetalPanel = { hue: 24, saturation: 2, light: [31, 34], joint: "#262322", perforated: false, rowMeters: 0.4, lengths: [1.2, 1.4], relief: [145, 160] };
export const BUFF_BRICK: MetalPanel = { hue: 30, saturation: 19, light: [50, 57], joint: "#94887a", perforated: false, rowMeters: 0.1, lengths: [0.28, 0.32], relief: [135, 165] };
export const TAUPE_BRICK: MetalPanel = { hue: 16, saturation: 12, light: [35, 41], joint: "#6b605a", perforated: false, rowMeters: 0.1, lengths: [0.28, 0.32], relief: [135, 165] };
export const RED_SANDSTONE: MetalPanel = {
  hue: 12, saturation: 22, light: [36, 42], joint: "#6b4a40", perforated: false, rowMeters: 0.4, lengths: [0.6, 0.95], relief: [143, 157],
  palette: [{ hue: 12, saturation: 22, light: 41 }, { hue: 10, saturation: 22, light: 37 }, { hue: 14, saturation: 24, light: 45 }, { hue: 11, saturation: 20, light: 39 }],
};
export const FORMED_CONCRETE: MetalPanel = { hue: 45, saturation: 4, light: [57, 61], joint: "#85847f", perforated: false, rowMeters: 1.6, relief: [146, 154] };
export const LIMESTONE_PANEL: MetalPanel = { hue: 40, saturation: 22, light: [69, 74], joint: "#a39a86", perforated: false, rowMeters: 0.8, lengths: [1.8, 3.2], relief: [146, 158] };
export const COURSED_LIMESTONE: MetalPanel = {
  hue: 35, saturation: 17, light: [52, 56], joint: "#83786a", perforated: false, rowMeters: 0.32, lengths: [0.9, 2.4], relief: [140, 164],
  palette: [{ hue: 36, saturation: 18, light: 55 }, { hue: 34, saturation: 16, light: 52 }, { hue: 29, saturation: 17, light: 54 }, { hue: 38, saturation: 16, light: 58 }, { hue: 33, saturation: 14, light: 50 }],
};
export const STEEL_SHEET: MetalPanel = { hue: 40, saturation: 2, light: [69, 72], joint: "#949594", perforated: false, rowMeters: 0.8, lengths: [2, 3.2], relief: [138, 162] };
export const MIRROR_SHEET: MetalPanel = { hue: 210, saturation: 4, light: [76, 82], joint: "#6d757b", perforated: false, rowMeters: 1, lengths: [2, 3.6], relief: [118, 180] };
export const COPPER_SHEET: MetalPanel = { hue: 14, saturation: 17, light: [15, 19], joint: "#1b1311", perforated: false, rowMeters: 1, lengths: [1.8, 2.6], relief: [142, 158] };
export const CAST_PANEL: MetalPanel = { hue: 35, saturation: 19, light: [58, 61], joint: "#847a69", perforated: false, rowMeters: 1.14, lengths: [1.6, 2.4], relief: [147, 153] };
export const GRANITE_SLAB: MetalPanel = { hue: 220, saturation: 2, light: [41, 46], joint: "#4c4d4f", perforated: false, rowMeters: 1.14, lengths: [1.5, 1.7], relief: [146, 154] };
export const TAUPE_PANEL: MetalPanel = { hue: 28, saturation: 5, light: [52, 54], joint: "#6d6562", perforated: false, rowMeters: 1.6, lengths: [2.6, 4] };
export const TEAL_PANEL: MetalPanel = {
  hue: 170, saturation: 28, light: [44, 46], joint: "#2f4a47", perforated: false, rowMeters: 0.57, lengths: [1.7, 3], relief: [140, 165],
  palette: [{ hue: 162, saturation: 24, light: 57 }, { hue: 163, saturation: 26, light: 49 }, { hue: 162, saturation: 22, light: 53 }, { hue: 162, saturation: 14, light: 37 }, { hue: 165, saturation: 16, light: 42 }, { hue: 186, saturation: 46, light: 37 }, { hue: 170, saturation: 9, light: 32 }],
};

export const BRONZE_PANEL: MetalPanel = { hue: 25, saturation: 10, light: [34, 36], joint: "#6d645d", perforated: false, rowMeters: 1.3, lengths: [1.3, 1.5], relief: [148, 152] };
export const SCORED_BLOCK: MetalPanel = { hue: 225, saturation: 3, light: [57, 64], joint: "#85888d", perforated: false, rowMeters: 0.3, lengths: [0.3, 0.32], relief: [145, 155] };
export const ROSE_PANEL: MetalPanel = { hue: 4, saturation: 38, light: [44, 46], joint: "#803c3a", perforated: false, rowMeters: 1.5, lengths: [0.7, 0.75], relief: [148, 152] };
export const RED_PANEL: MetalPanel = {
  hue: 6, saturation: 38, light: [36, 38], joint: "#4a211d", perforated: false, rowMeters: 0.57, lengths: [1.6, 2.7], relief: [142, 160],
  palette: [{ hue: 7, saturation: 42, light: 40 }, { hue: 4, saturation: 38, light: 31 }, { hue: 10, saturation: 40, light: 44 }, { hue: 5, saturation: 36, light: 36 }],
};
export const SLATE_ROOF: MetalPanel = {
  hue: 30, saturation: 5, light: [40, 46], joint: "#3f3d3c", perforated: false, rowMeters: 0.24, lengths: [0.24, 0.36], relief: [115, 200],
  palette: [{ hue: 28, saturation: 6, light: 44 }, { hue: 25, saturation: 5, light: 41 }, { hue: 215, saturation: 3, light: 42 }, { hue: 30, saturation: 8, light: 47 }, { hue: 220, saturation: 3, light: 39 }],
};
export const GREEN_SHINGLE: MetalPanel = {
  hue: 130, saturation: 5, light: [36, 41], joint: "#343836", perforated: false, rowMeters: 0.15, lengths: [0.2, 0.4], relief: [120, 185],
  palette: [{ hue: 130, saturation: 5, light: 39 }, { hue: 140, saturation: 6, light: 42 }, { hue: 110, saturation: 4, light: 36 }, { hue: 150, saturation: 4, light: 44 }],
};
export const WOOD_SHINGLE: MetalPanel = {
  hue: 18, saturation: 10, light: [25, 31], joint: "#1d1715", perforated: false, rowMeters: 0.17, lengths: [0.14, 0.26], relief: [110, 200],
  palette: [{ hue: 18, saturation: 11, light: 34 }, { hue: 20, saturation: 10, light: 39 }, { hue: 14, saturation: 9, light: 31 }, { hue: 24, saturation: 12, light: 43 }],
};
export const PATINA_PANEL: MetalPanel = {
  hue: 158, saturation: 14, light: [54, 58], joint: "#4d5a54", perforated: false, rowMeters: 0.62, lengths: [1.8, 3.4], relief: [142, 160],
  palette: [{ hue: 158, saturation: 10, light: 60 }, { hue: 160, saturation: 11, light: 57 }, { hue: 156, saturation: 9, light: 55 }, { hue: 164, saturation: 13, light: 55 }, { hue: 145, saturation: 7, light: 51 }],
};

export function createMetalPanelTextures(random: Random, { hue, saturation, light, joint, perforated, rowMeters = 1, lengths = rowMeters < 1 ? [1.2, 3] : [2.4, 5], relief = [150, 150], palette = [] }: MetalPanel): SurfaceTextures {
  const sheets = layBlocks(random, { minHeight: rowMeters, maxHeight: rowMeters, minWidth: lengths[0], maxWidth: lengths[1], tileMeters: METAL_PANEL_TILE_METERS })
    .map((block) => ({ ...block, hue, saturation, light: randomBetween(random, light[0], light[1]), ...palette[Math.floor(random() * palette.length)], relief: randomBetween(random, relief[0], relief[1]) }));
  const patches = perforated ? sheets.filter(() => random() < 0.3).map((sheet) => ({ ...sheet, y: sheet.y + sheet.height * 0.5, height: sheet.height * 0.46, light: sheet.light - randomBetween(random, 1.5, 4) })) : [];
  return paintSurface({ blocks: [...sheets, ...patches], random, mortar: joint, mortarPixels: perforated ? 0.6 : 1.2, bedPixels: perforated ? 5 : 2.4, grain: perforated ? 60000 : 0, blotches: 0 });
}

export const CHANNEL_GLASS_TILE_METERS = 3;
const CHANNEL = { size: 1024, strips: 10 } as const;

export function createChannelGlassTextures(random: Random): SurfaceTextures {
  const { size, strips } = CHANNEL;
  const wide = size / strips;
  const blocks = Array.from({ length: strips }, (_, index): Block => ({ x: index * wide, y: -20, width: wide, height: size + 40, hue: 168, saturation: 16, light: randomBetween(random, 74, 82), relief: 160 }));
  return paintSurface({ blocks, random, mortar: "#7d9490", mortarPixels: 7, grain: 0, blotches: 20, size });
}

export const RIBBED_PANEL_TILE_METERS = 5.875;
const RIBBED = { size: 2048, rows: 4, strips: 28, ribs: 3, joint: 14 } as const;

export function createRibbedPanelTextures(random: Random): SurfaceTextures {
  const { size, rows, strips, ribs, joint } = RIBBED;
  const [high, wide] = [size / rows, size / strips / ribs];
  const blocks = Array.from({ length: rows * strips }, (_, index) => {
    const [row, strip] = [Math.floor(index / strips), index % strips];
    const tone = { hue: randomBetween(random, 14, 28), saturation: randomBetween(random, 6, 13), light: randomBetween(random, 77, 87) };
    return Array.from({ length: ribs }, (_unused, rib): Block => ({ ...tone, x: (strip * ribs + rib) * wide, y: row * high, width: wide, height: high - joint, relief: rib === 1 ? 175 : 135 }));
  }).flat();
  return paintSurface({ blocks, random, mortar: "#8b8683", mortarPixels: 1.6, grain: 12000, blotches: 40, size });
}

type Coursing = Readonly<{ minHeight: number; maxHeight: number; minWidth: number; maxWidth: number; tileMeters: number }>;

function layBlocks(random: Random, { minHeight, maxHeight, minWidth, maxWidth, tileMeters }: Coursing): Block[] {
  const scale = SIZE / tileMeters;
  const rows = splitLength(random, SIZE, minHeight * scale, maxHeight * scale);
  return rows.flatMap(({ start: y, size: height }) => {
    const shift = random() * SIZE;
    return splitLength(random, SIZE, minWidth * scale, maxWidth * scale).map(({ start, size }) => ({
      x: (start + shift) % SIZE, y, width: size, height, ...blockTone(random, y / SIZE), relief: randomBetween(random, 120, 190),
    }));
  });
}

function splitLength(random: Random, total: number, min: number, max: number): { start: number; size: number }[] {
  const sizes: number[] = [];
  let used = 0;
  while (used < total) {
    const size = randomBetween(random, min, max);
    sizes.push(size);
    used += size;
  }
  const fit = total / used;
  let start = 0;
  return sizes.map((size) => {
    const piece = { start, size: size * fit };
    start += piece.size;
    return piece;
  });
}

function blockTone(random: Random, depth: number): Pick<Block, "hue" | "light" | "saturation"> {
  const roll = random();
  const brownShare = 0.02 + 0.16 * Math.max(0, Math.sin(depth * Math.PI * 2 - 0.6)) ** 3;
  if (roll < brownShare) return { hue: randomBetween(random, 31, 36), saturation: 24, light: randomBetween(random, 54, 62) };
  if (roll < brownShare * 2.2) return { hue: randomBetween(random, 34, 39), saturation: 23, light: randomBetween(random, 62, 67) };
  return { hue: randomBetween(random, 38, 43), saturation: randomBetween(random, 18, 23), light: randomBetween(random, 68, 72.5) };
}

type Paint = Readonly<{ blocks: readonly Block[]; random: Random; mortar: string; mortarPixels: number; bedPixels?: number; grain: number; blotches: number; size?: number }>;

function paintSurface({ blocks, random, mortar, mortarPixels, bedPixels = mortarPixels, grain, blotches, size = SIZE }: Paint): SurfaceTextures {
  const color = blankCanvas(size);
  const relief = blankCanvas(size);
  color.fillStyle = mortar;
  color.fillRect(0, 0, size, size);
  relief.fillStyle = "#3a3a3a";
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
  return { color: asTexture(color, SRGBColorSpace), relief: asTexture(relief, NoColorSpace) };
}

function weatherStain(context: CanvasRenderingContext2D, random: Random, size: number = SIZE): void {
  const [x, y, radius] = [random() * size, random() * size, randomBetween(random, 30, 190)];
  const stain = context.createRadialGradient(x, y, 0, x, y, radius);
  const tone = random() < 0.6 ? "96, 74, 50" : "255, 246, 226";
  stain.addColorStop(0, `rgba(${tone}, 0.085)`);
  stain.addColorStop(1, `rgba(${tone}, 0)`);
  context.fillStyle = stain;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function createPatinaTextures(random: Random): SurfaceTextures {
  const color = blankCanvas();
  const relief = blankCanvas();
  color.fillStyle = "#9c9d9c";
  color.fillRect(0, 0, SIZE, SIZE);
  relief.fillStyle = "#808080";
  relief.fillRect(0, 0, SIZE, SIZE);
  for (let index = 0; index < 700; index++) weatherStain(color, random);
  return { color: asTexture(color, SRGBColorSpace), relief: asTexture(relief, NoColorSpace) };
}

function blankCanvas(size: number = SIZE): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return requirePresent(canvas.getContext("2d", { willReadFrequently: true }), "2D canvas context");
}

function asTexture(context: CanvasRenderingContext2D, colorSpace: typeof SRGBColorSpace | typeof NoColorSpace): CanvasTexture {
  const texture = new CanvasTexture(context.canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = 16;
  return texture;
}
