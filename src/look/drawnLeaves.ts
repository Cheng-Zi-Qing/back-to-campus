import type { Texture } from "three";
import type { LeafShape, TreeRecipe } from "../assets/trees/recipes";
import { LEAF_TEXTURE_SIZE } from "../assets/trees/leafTextures";
import { drawTexture } from "../campus/canvasTextures";
import { randomBetween } from "../random";
import type { Random } from "../random";

type Brush = Readonly<{ leaves: number; length: number; width: number; core: number }>;

const SPRAY_SHARE = 0.62;
const SPRAY_COUNT = 2;
const GOLDEN_ANGLE = 2.39996;
const RIM = 390;
const BROAD: Brush = { leaves: 64, length: 118, width: 62, core: 210 };
const NEEDLE: Brush = { leaves: 110, length: 150, width: 24, core: 170 };

export const inSmallerSprays = (recipe: TreeRecipe): TreeRecipe => ({ ...recipe, spraySize: recipe.spraySize * SPRAY_SHARE, spraysPerClump: recipe.spraysPerClump * SPRAY_COUNT });

export function createDrawnLeafTexture(shape: LeafShape, random: Random): Texture {
  const { leaves, length, width, core } = shape === "needle" ? NEEDLE : BROAD;
  return drawTexture(LEAF_TEXTURE_SIZE, LEAF_TEXTURE_SIZE, (context) => {
    context.translate(LEAF_TEXTURE_SIZE / 2, LEAF_TEXTURE_SIZE / 2);
    context.fillStyle = "hsl(50 8% 80%)";
    context.beginPath();
    context.arc(0, 0, core, 0, Math.PI * 2);
    context.fill();
    for (let leaf = 0; leaf < leaves; leaf++) {
      const angle = leaf * GOLDEN_ANGLE;
      const out = Math.sqrt((leaf + 0.5) / leaves) * RIM;
      context.save();
      context.translate(Math.cos(angle) * out, Math.sin(angle) * out);
      context.rotate(angle + randomBetween(random, -0.8, 0.8));
      context.fillStyle = `hsl(50 8% ${randomBetween(random, 74, 90)}%)`;
      context.beginPath();
      context.ellipse(0, 0, length * randomBetween(random, 0.8, 1.1), width, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  });
}
