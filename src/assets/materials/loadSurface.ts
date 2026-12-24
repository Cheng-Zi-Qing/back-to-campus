import { ImageLoader, NoColorSpace, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import type { Texture } from "three";
import { loadPicture } from "../loadPicture";
import { SURFACES, surfaceUrl } from "./catalog";
import type { SurfaceMap, SurfaceName } from "./catalog";
import { linearGain } from "./matchColor";

export type Surface = Readonly<{ color: Texture; normal: Texture; rough: Texture; gain: Vector3; tileMeters: number }>;

export async function loadSurface(name: SurfaceName): Promise<Surface> {
  const { averageColor, targetColor, tileMeters } = SURFACES[name];
  const load = async (map: SurfaceMap): Promise<Texture> => {
    const texture = await loadPicture(surfaceUrl(name, map));
    texture.colorSpace = map === "color" ? SRGBColorSpace : NoColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 16;
    return texture;
  };
  const [color, normal, rough] = await Promise.all([load("color"), load("normal"), load("rough")]);
  return { color, normal, rough, gain: new Vector3(...linearGain(averageColor, targetColor)), tileMeters };
}

export type SurfaceImages = Readonly<{ color: HTMLImageElement; normal: HTMLImageElement; filter: string }>;

export async function loadSurfaceImages(name: SurfaceName): Promise<SurfaceImages> {
  const [color, normal] = await Promise.all([new ImageLoader().loadAsync(surfaceUrl(name, "color")), new ImageLoader().loadAsync(surfaceUrl(name, "normal"))]);
  return { color, normal, filter: colorFilter(name) };
}

function colorFilter(name: SurfaceName): string {
  const { averageColor, targetColor } = SURFACES[name];
  const id = `match-${name}`;
  if (document.getElementById(id) === null) {
    const [red, green, blue] = linearGain(averageColor, targetColor);
    const holder = document.createElement("div");
    holder.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${id}" color-interpolation-filters="linearRGB"><feColorMatrix values="${red} 0 0 0 0 0 ${green} 0 0 0 0 0 ${blue} 0 0 0 0 0 1 0"/></filter></svg>`;
    document.body.append(holder);
  }
  return `url(#${id})`;
}
