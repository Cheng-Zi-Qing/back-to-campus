import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { requirePresent } from "../invariant";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Facade } from "./riverside";

const FACADE_PIXELS = 512;
const BAYS_PER_TILE = 4;
const LIT_WINDOW_SHARE = 0.34;
const GROUND_PIXELS = 512;
const GROUND_SPECKLES = 9000;

type FacadeStyle = Readonly<{ wall: string; trim: string; window: string; windowWidth: number; windowHeight: number }>;

const FACADE_STYLES: Readonly<Record<Facade, FacadeStyle>> = {
  brick: { wall: "#8a4636", trim: "#cdbb9f", window: "#232833", windowWidth: 0.42, windowHeight: 0.56 },
  limestone: { wall: "#cbbfa6", trim: "#e2d8c3", window: "#272b35", windowWidth: 0.38, windowHeight: 0.6 },
  concrete: { wall: "#9a948b", trim: "#b3ada3", window: "#22262e", windowWidth: 0.7, windowHeight: 0.4 },
  glass: { wall: "#5a3a30", trim: "#3b3330", window: "#33404f", windowWidth: 0.88, windowHeight: 0.8 },
};

export type FacadeTextures = Readonly<{ color: CanvasTexture; glow: CanvasTexture }>;

export function drawTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(requirePresent(canvas.getContext("2d"), "2D canvas context"));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const repeating = (texture: CanvasTexture): CanvasTexture => {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
};

export function createFacadeTextures(facade: Facade, random: Random): FacadeTextures {
  const style = FACADE_STYLES[facade];
  const bay = FACADE_PIXELS / BAYS_PER_TILE;
  const windows = Array.from({ length: BAYS_PER_TILE * BAYS_PER_TILE }, (_, index) => ({
    x: (index % BAYS_PER_TILE) * bay + (bay * (1 - style.windowWidth)) / 2,
    y: Math.floor(index / BAYS_PER_TILE) * bay + (bay * (1 - style.windowHeight)) / 2,
    lit: random() < LIT_WINDOW_SHARE,
    warmth: randomBetween(random, 0.45, 1),
  }));
  const width = bay * style.windowWidth;
  const height = bay * style.windowHeight;

  const color = drawTexture(FACADE_PIXELS, FACADE_PIXELS, (context) => {
    context.fillStyle = style.wall;
    context.fillRect(0, 0, FACADE_PIXELS, FACADE_PIXELS);
    speckle(context, random, 2500, 0.07);
    for (const { x, y } of windows) {
      context.fillStyle = style.trim;
      context.fillRect(x - 5, y - 5, width + 10, height + 14);
      context.fillStyle = style.window;
      context.fillRect(x, y, width, height);
      context.fillStyle = style.trim;
      context.fillRect(x + width / 2 - 2, y, 4, height);
      context.fillRect(x, y + height * 0.45, width, 4);
    }
  });
  const glow = drawTexture(FACADE_PIXELS, FACADE_PIXELS, (context) => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, FACADE_PIXELS, FACADE_PIXELS);
    for (const { x, y, warmth } of windows.filter(({ lit }) => lit)) {
      context.fillStyle = `rgba(255, 184, 98, ${warmth})`;
      context.fillRect(x, y, width / 2 - 2, height);
      context.fillRect(x + width / 2 + 2, y, width / 2 - 2, height);
    }
  });
  return { color: repeating(color), glow: repeating(glow) };
}

export function createGroundTexture(baseColor: string, random: Random): CanvasTexture {
  return repeating(
    drawTexture(GROUND_PIXELS, GROUND_PIXELS, (context) => {
      context.fillStyle = baseColor;
      context.fillRect(0, 0, GROUND_PIXELS, GROUND_PIXELS);
      speckle(context, random, GROUND_SPECKLES, 0.12);
    }),
  );
}

export function createPavingTexture(random: Random): CanvasTexture {
  return repeating(
    drawTexture(GROUND_PIXELS, GROUND_PIXELS, (context) => {
      context.fillStyle = "#a59c90";
      context.fillRect(0, 0, GROUND_PIXELS, GROUND_PIXELS);
      speckle(context, random, GROUND_SPECKLES, 0.09);
      context.strokeStyle = "rgba(50, 42, 38, 0.55)";
      context.lineWidth = 4;
      context.strokeRect(0, 0, GROUND_PIXELS, GROUND_PIXELS);
    }),
  );
}

function speckle(context: CanvasRenderingContext2D, random: Random, count: number, opacity: number): void {
  const { width, height } = context.canvas;
  for (let index = 0; index < count; index++) {
    context.fillStyle = random() < 0.5 ? `rgba(0, 0, 0, ${opacity})` : `rgba(255, 240, 210, ${opacity})`;
    context.fillRect(random() * width, random() * height, randomBetween(random, 1, 4), randomBetween(random, 1, 4));
  }
}
