import { Color, ImageLoader, LinearSRGBColorSpace } from "three";
import type { Texture } from "three";
import { drawTexture } from "../../campus/canvasTextures";
import { pictureAddress } from "../pictureAddress";
import { pick } from "./chooseSpecies";
import { requirePresent } from "../../invariant";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import type { LeafShape } from "./recipes";

export const LEAF_TEXTURE_SIZE = 1024;
const REACH = 470;
const BLADE_COUNT = 8;
const FROND_STEM_ANGLES = [0, 0, Math.PI] as const;
const GOLDEN_ANGLE = 2.39996;
const TWIG_LENGTH = [80, 150] as const;
const SPRIG_LENGTH = [210, 400] as const;
const SPRIG_HEART = 40;
const LEAF_TO_LEAF = [0.6, 1.25] as const;
const BRIGHTNESS_STEP = 0.04;
const TWIG_COLOR = "hsl(32 18% 42%)";

export type LeafPhotos = Readonly<{ blades: readonly HTMLImageElement[]; fronds: readonly HTMLImageElement[] }>;
type Twigs = Readonly<{ count: number; spacing: number; leafLength: readonly [number, number]; spread: number; isSprig: boolean }>;
type LeafSource = Readonly<{ photos: LeafPhotos; random: Random; brightness: number }>;
type LeafPainter = (context: CanvasRenderingContext2D, length: number, source: LeafSource) => void;

const TWIGS: Readonly<Record<LeafShape, Twigs>> = {
  oval: { count: 13, spacing: 30, leafLength: [78, 112], spread: 0.95, isSprig: true },
  lobed: { count: 12, spacing: 36, leafLength: [84, 122], spread: 1, isSprig: true },
  fan: { count: 13, spacing: 30, leafLength: [64, 92], spread: 1.1, isSprig: true },
  leaflet: { count: 11, spacing: 52, leafLength: [140, 190], spread: 0.8, isSprig: true },
  needle: { count: 95, spacing: 3.6, leafLength: [26, 44], spread: 0.6, isSprig: false },
};

let leafPhotos: Promise<LeafPhotos> | undefined;
export const loadLeafPhotos = (): Promise<LeafPhotos> => (leafPhotos ??= fetchLeafPhotos());

async function fetchLeafPhotos(): Promise<LeafPhotos> {
  const load = (name: string): Promise<HTMLImageElement> => new ImageLoader().loadAsync(pictureAddress(`/textures/leaves/${name}.png`));
  const [blades, fronds] = await Promise.all([
    Promise.all(Array.from({ length: BLADE_COUNT }, (_, index) => load(`blade_${index}`))),
    Promise.all(FROND_STEM_ANGLES.map((_, index) => load(`frond_${index}`))),
  ]);
  return { blades, fronds };
}

export function createLeafTexture(shape: LeafShape, photos: LeafPhotos, random: Random): Texture {
  const { count, spacing, leafLength, spread, isSprig } = TWIGS[shape];
  return drawTexture(LEAF_TEXTURE_SIZE, LEAF_TEXTURE_SIZE, (context) => {
    for (let twig = 0; twig < count; twig++) {
      context.save();
      const heading = twig * GOLDEN_ANGLE;
      const length = isSprig ? randomBetween(random, ...SPRIG_LENGTH) : randomBetween(random, ...TWIG_LENGTH);
      const start = isSprig ? randomBetween(random, 0, SPRIG_HEART) : Math.sqrt((twig + 0.5) / count) * (REACH - length - leafLength[1]) * randomBetween(random, 0.85, 1);
      context.translate(LEAF_TEXTURE_SIZE / 2 + Math.cos(heading) * start, LEAF_TEXTURE_SIZE / 2 + Math.sin(heading) * start);
      context.rotate(heading + randomBetween(random, -0.9, 0.9) * (isSprig ? 0.4 : 1));
      const bend = randomBetween(random, -0.16, 0.16);
      const sag = (along: number): number => bend * along * (along / length);
      context.strokeStyle = TWIG_COLOR;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(length / 2, 0, length, sag(length));
      context.stroke();
      let side = 1;
      for (let along = length * 0.12; along <= length; along += spacing * randomBetween(random, 0.75, 1.25)) {
        side = -side;
        context.save();
        context.translate(along, sag(along));
        const isTip = along + spacing > length;
        context.rotate(isTip ? randomBetween(random, -0.2, 0.2) : side * spread * randomBetween(random, 0.6, 1.25));
        const brightness = randomBetween(random, ...LEAF_TO_LEAF);
        LEAF_PAINTERS[shape](context, randomBetween(random, ...leafLength), { photos, random, brightness });
        context.restore();
      }
      context.restore();
    }
  });
}

const litPhotos = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>();

function lit(photo: HTMLImageElement, brightness: number): HTMLCanvasElement {
  const step = Math.round(brightness / BRIGHTNESS_STEP);
  const known = litPhotos.get(photo) ?? new Map<number, HTMLCanvasElement>();
  litPhotos.set(photo, known);
  const found = known.get(step);
  if (found !== undefined) return found;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [photo.width, photo.height];
  const context = requirePresent(canvas.getContext("2d"), "2D canvas context");
  context.filter = `brightness(${(step * BRIGHTNESS_STEP).toFixed(2)})`;
  context.drawImage(photo, 0, 0);
  known.set(step, canvas);
  return canvas;
}

function needleColor(random: Random, brightness: number): string {
  const { r, g, b } = new Color().setHSL(randomBetween(random, 70, 95) / 360, 0.14, randomBetween(random, 58, 88) / 100, LinearSRGBColorSpace);
  return `rgb(${[r, g, b].map((part) => Math.min(255, Math.round(part * brightness * 255))).join(" ")})`;
}

const LEAF_PAINTERS: Readonly<Record<LeafShape, LeafPainter>> = {
  oval: (context, length, { photos, random, brightness }) => {
    const photo = pick(photos.blades, random);
    const width = Math.max(length * 0.46, (photo.width / photo.height) * length);
    context.rotate(Math.PI / 2);
    context.drawImage(lit(photo, brightness), -width / 2, -length, width, length);
  },
  leaflet: (context, length, { photos, random, brightness }) => {
    const index = Math.floor(random() * photos.fronds.length);
    const photo = pick(photos.fronds.slice(index, index + 1), random);
    context.translate(length / 2, 0);
    context.rotate(FROND_STEM_ANGLES[index] ?? 0);
    const height = (photo.height / photo.width) * length;
    context.drawImage(lit(photo, brightness), -length / 2, -height / 2, length, height);
  },
  lobed: (context, length, source) => {
    paintPhotoInside(context, length, source, () => {
      context.moveTo(0, 0);
      for (const [x, y] of LOBED_OUTLINE) context.lineTo(x * length, y * length);
      for (const [x, y] of LOBED_OUTLINE.toReversed()) context.lineTo(x * length, -y * length);
    });
  },
  fan: (context, length, source) => {
    paintPhotoInside(context, length, source, () => {
      context.moveTo(0, 0);
      context.quadraticCurveTo(length * 0.4, -length * 0.16, length * 0.5, -length * 0.62);
      context.quadraticCurveTo(length * 1.02, -length * 0.42, length * 0.98, -length * 0.06);
      context.lineTo(length * 0.76, 0);
      context.lineTo(length * 0.98, length * 0.06);
      context.quadraticCurveTo(length * 1.02, length * 0.42, length * 0.5, length * 0.62);
      context.quadraticCurveTo(length * 0.4, length * 0.16, 0, 0);
    });
  },
  needle: (context, length, { random, brightness }) => {
    context.fillStyle = needleColor(random, brightness);
    context.fillRect(0, -1.2, length, 2.4);
  },
};

const LOBED_OUTLINE = [
  [0.18, 0.05], [0.12, 0.3], [0.26, 0.24], [0.32, 0.5], [0.42, 0.36], [0.56, 0.52], [0.56, 0.24], [0.76, 0.3], [0.74, 0.14], [1, 0],
] as const;

function paintPhotoInside(context: CanvasRenderingContext2D, length: number, { photos, random, brightness }: LeafSource, outline: () => void): void {
  const photo = pick(photos.blades, random);
  context.beginPath();
  outline();
  context.clip();
  context.rotate(Math.PI / 2);
  context.drawImage(lit(photo, brightness), photo.width * 0.25, photo.height * 0.2, photo.width * 0.5, photo.height * 0.65, -length * 0.65, -length * 1.02, length * 1.3, length * 1.04);
}
