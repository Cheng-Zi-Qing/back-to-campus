import { LinearFilter, RepeatWrapping } from "three";
import type { ColorSpace, Texture } from "three";
import { loadPicture } from "../assets/loadPicture";
import type { Direction } from "../sunset/sunDirection";

export const panoramaGlsl = /* glsl */ `
  uniform sampler2D uPanorama;
  uniform float uTurn;
  uniform float uDrift;

  vec4 panoramaDrifted(vec3 ray, float drift) {
    float elevation = asin(clamp(ray.y, 0.0, 1.0));
    return textureLod(uPanorama, vec2(atan(ray.z, ray.x) / 6.2831853 + 0.5 + uTurn + drift, clamp(elevation / 1.5707963, 0.001, 0.999)), 0.0);
  }

  vec4 panoramaAlong(vec3 ray, float freedom) {
    return panoramaDrifted(ray, uDrift * freedom);
  }
`;

export const sunTurn = (sunAcross: number, sun: Pick<Direction, "x" | "z">): number => sunAcross - (Math.atan2(sun.z, sun.x) / (2 * Math.PI) + 0.5);

export async function loadSkyPicture(url: string, colorSpace: ColorSpace): Promise<Texture> {
  const picture = await loadPicture(url);
  picture.colorSpace = colorSpace;
  picture.wrapS = RepeatWrapping;
  picture.minFilter = LinearFilter;
  picture.generateMipmaps = false;
  return picture;
}
