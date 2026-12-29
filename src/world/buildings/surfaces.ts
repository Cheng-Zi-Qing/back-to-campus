import { Color, MeshStandardMaterial, NoColorSpace, RepeatWrapping, Vector2 } from "three";
import type { MeshStandardMaterialParameters, Texture } from "three";
import { SURFACES } from "../../assets/materials/catalog";
import type { Rgb, SurfaceName } from "../../assets/materials/catalog";
import { loadSurface } from "../../assets/materials/loadSurface";
import { showBrickFaces } from "../../architecture/brickFaces";
import { createRubbleTextures } from "../../architecture/rubble";
import { createTintedBrick } from "../../architecture/tintedBrick";
import { createWindowGlass } from "../../architecture/windowGlass";
import { drawTexture } from "../../campus/canvasTextures";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import type { SurfaceKey } from "./meshWriter";

export type SurfaceMaterials = Readonly<Record<SurfaceKey, MeshStandardMaterial>>;
type Pattern = Readonly<{ meters: number; grain: number; paint: (context: CanvasRenderingContext2D, random: Random) => void; carve: (context: CanvasRenderingContext2D) => void }>;

const PIXELS = 512;
const FLAT_NORMAL = "rgb(128, 128, 255)";
const SIDING_LAPS = 8;
const SHINGLE_ROWS = 8;
const SHINGLES_PER_ROW = 8;
const RIBS = 6;
const STONE_COURSES = 4;
const STONES_PER_COURSE = 2;

export async function createSurfaceMaterials(random: Random): Promise<SurfaceMaterials> {
  const [concrete, realBrick] = await Promise.all([photographed("sidewalk", 0.3), loadSurface("mallBrick")]);
  showBrickFaces(realBrick);
  const rubble = createRubbleTextures(random);
  return {
    brick: createTintedBrick(),
    rubble: new MeshStandardMaterial({ map: rubble.color, bumpMap: rubble.relief, bumpScale: 4, roughness: 0.95, vertexColors: true }),
    concrete,
    stone: patterned(STONE, random, { roughness: 0.9 }),
    siding: patterned(SIDING, random, { roughness: 0.72 }),
    metal: patterned(METAL, random, { roughness: 0.5, metalness: 0.25 }),
    shingle: patterned(SHINGLE, random, { roughness: 0.96 }),
    paint: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    glass: createWindowGlass({ vertexColors: true }),
    void: new MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  };
}

async function photographed(name: SurfaceName, relief: number): Promise<MeshStandardMaterial> {
  const { color, normal, rough } = await loadSurface(name);
  const { averageColor, tileMeters } = SURFACES[name];
  for (const texture of [color, normal, rough]) texture.repeat.setScalar(1 / tileMeters);
  return new MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: rough, normalScale: new Vector2(relief, relief), vertexColors: true, color: cancelling(averageColor) });
}

function cancelling([red, green, blue]: Rgb): Color {
  const average = new Color(`rgb(${red}, ${green}, ${blue})`);
  return new Color().setRGB(1 / average.r, 1 / average.g, 1 / average.b);
}

function patterned({ meters, grain, paint, carve }: Pattern, random: Random, look: MeshStandardMaterialParameters): MeshStandardMaterial {
  const map = drawTexture(PIXELS, PIXELS, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, PIXELS, PIXELS);
    paint(context, random);
    speckle(context, random, grain);
  });
  const normalMap = drawTexture(PIXELS, PIXELS, (context) => {
    context.fillStyle = FLAT_NORMAL;
    context.fillRect(0, 0, PIXELS, PIXELS);
    carve(context);
  });
  normalMap.colorSpace = NoColorSpace;
  for (const texture of [map, normalMap]) tiled(texture, meters);
  return new MeshStandardMaterial({ ...look, map, normalMap, normalScale: new Vector2(1, 1), vertexColors: true });
}

function tiled(texture: Texture, meters: number): void {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / meters);
  texture.anisotropy = 16;
}

const shade = (strength: number): string => `rgba(0, 0, 0, ${strength})`;

function speckle(context: CanvasRenderingContext2D, random: Random, strength: number): void {
  for (let speck = 0; speck < 9000; speck++) {
    context.fillStyle = shade(random() * strength);
    context.fillRect(random() * PIXELS, random() * PIXELS, randomBetween(random, 1, 5), randomBetween(random, 1, 3));
  }
}

const eachRow = (rows: number, visit: (y: number, high: number, row: number) => void): void => {
  for (let row = 0; row < rows; row++) visit((row * PIXELS) / rows, PIXELS / rows, row);
};

const SIDING: Pattern = {
  meters: 1,
  grain: 0.05,
  paint: (context, random) => eachRow(SIDING_LAPS, (y, high) => {
    context.fillStyle = shade(random() * 0.05);
    context.fillRect(0, y, PIXELS, high);
    context.fillStyle = shade(0.42);
    context.fillRect(0, y, PIXELS, high * 0.08);
    context.fillStyle = shade(0.14);
    context.fillRect(0, y + high * 0.08, PIXELS, high * 0.1);
  }),
  carve: (context) => eachRow(SIDING_LAPS, (y, high) => {
    context.fillStyle = "rgb(128, 116, 254)";
    context.fillRect(0, y, PIXELS, high);
    context.fillStyle = "rgb(128, 40, 210)";
    context.fillRect(0, y + high * 0.94, PIXELS, high * 0.06);
  }),
};

const SHINGLE: Pattern = {
  meters: 1.2,
  grain: 0.22,
  paint: (context, random) => eachRow(SHINGLE_ROWS, (y, high, row) => {
    const wide = PIXELS / SHINGLES_PER_ROW;
    for (let column = -1; column < SHINGLES_PER_ROW; column++) {
      const x = (column + (row % 2) / 2) * wide;
      context.fillStyle = shade(random() * 0.2);
      context.fillRect(x, y, wide, high);
      context.fillStyle = shade(0.4);
      context.fillRect(x, y, 3, high);
    }
    context.fillStyle = shade(0.5);
    context.fillRect(0, y + high - 5, PIXELS, 5);
  }),
  carve: (context) => eachRow(SHINGLE_ROWS, (y, high) => {
    context.fillStyle = "rgb(128, 60, 220)";
    context.fillRect(0, y + high - 6, PIXELS, 6);
  }),
};

const METAL: Pattern = {
  meters: 1.8,
  grain: 0.04,
  paint: (context) => {
    for (let rib = 0; rib < RIBS; rib++) {
      context.fillStyle = shade(0.22);
      context.fillRect((rib * PIXELS) / RIBS, 0, 8, PIXELS);
    }
  },
  carve: (context) => {
    for (let rib = 0; rib < RIBS; rib++) {
      const x = (rib * PIXELS) / RIBS;
      context.fillStyle = "rgb(60, 128, 220)";
      context.fillRect(x, 0, 6, PIXELS);
      context.fillStyle = "rgb(196, 128, 220)";
      context.fillRect(x + 12, 0, 6, PIXELS);
    }
  },
};

const eachStone = (visit: (x: number, y: number, size: readonly [number, number]) => void): void =>
  eachRow(STONE_COURSES, (y, high, row) => {
    const wide = PIXELS / STONES_PER_COURSE;
    for (let column = -1; column < STONES_PER_COURSE; column++) visit((column + (row % 2) / 2) * wide, y, [wide, high]);
  });

const STONE: Pattern = {
  meters: 2.4,
  grain: 0.1,
  paint: (context, random) => eachStone((x, y, [wide, high]) => {
    context.fillStyle = shade(random() * 0.12);
    context.fillRect(x, y, wide, high);
    context.fillStyle = shade(0.32);
    context.fillRect(x, y, wide, 3);
    context.fillRect(x, y, 3, high);
  }),
  carve: (context) => eachStone((x, y, [wide, high]) => {
    context.fillStyle = "rgb(128, 72, 226)";
    context.fillRect(x, y, wide, 3);
    context.fillStyle = "rgb(72, 128, 226)";
    context.fillRect(x, y, 3, high);
  }),
};

