import type { Texture } from "three";
import type { CampusPlan } from "../world/campusPlan";

export type Underfoot = "lawn" | "paving" | "ballast" | "water";
const LAWN_BELOW = 127;
const ON_A_DECK = 0.35;
const ASK_AGAIN_METERS = 0.4;

export function createUnderfoot({ terrain, summary: { waterLevel } }: CampusPlan, cover: Texture): (x: number, z: number, height: number) => Underfoot {
  const pixel = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const { west, east, north, south } = terrain.area;
  let asked = { x: Number.NaN, z: Number.NaN, found: "paving" as Underfoot };

  function coverAt(x: number, z: number): Underfoot {
    const image = cover.image as (CanvasImageSource & Readonly<{ width: number; height: number }>) | undefined;
    const [across, down] = [(x - west) / (east - west), (z - north) / (south - north)];
    if (pixel === null || image === undefined || across < 0 || across >= 1 || down < 0 || down >= 1) return "paving";
    pixel.drawImage(image, Math.floor(across * image.width), Math.floor(down * image.height), 1, 1, 0, 0, 1, 1);
    const [walk = 0, road = 0, ballast = 0] = pixel.getImageData(0, 0, 1, 1).data;
    if (ballast > LAWN_BELOW) return "ballast";
    return walk > LAWN_BELOW || road > LAWN_BELOW ? "paving" : "lawn";
  }

  return (x, z, height) => {
    const ground = terrain.heightAt(x, z);
    if (ground < waterLevel && height < waterLevel + ON_A_DECK) return "water";
    if (height > ground + ON_A_DECK) return "paving";
    if (!(Math.hypot(x - asked.x, z - asked.z) < ASK_AGAIN_METERS)) asked = { x, z, found: coverAt(x, z) };
    return asked.found;
  };
}
