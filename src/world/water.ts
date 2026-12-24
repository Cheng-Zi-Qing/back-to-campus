import { Color, PlaneGeometry, Vector3 } from "three";
import type { Texture } from "three";
import { Water } from "three/addons/objects/Water.js";
import type { Random } from "../random";
import { createRippleNormals } from "../sunset/river";
import type { HeightGrid } from "./heightGrid";
import { shadeAsLake } from "./lakeSurface";
import { shadeAsRiver } from "./riverSurface";
import type { MapSummary } from "./mapPackage";

const EXTENT_BEYOND_MAP = 1500;
const REFLECTION_SIZE = 1024;

export type WaterSun = Readonly<{ direction: Vector3; color: Color; bodyLight: Color }>;
export type WaterSurface = Readonly<{ mesh: Water; setSun: (sun: WaterSun) => void; advance: (seconds: number) => void }>;

export type Shore = Readonly<{ terrain: HeightGrid; surfaces: Texture }>;

export function createWaterSurface({ areaMeters: area, waterLevel, water }: MapSummary, shore: Shore, random: Random): WaterSurface {
  const mesh = new Water(new PlaneGeometry(area.east - area.west + EXTENT_BEYOND_MAP, area.south - area.north + EXTENT_BEYOND_MAP), {
    textureWidth: REFLECTION_SIZE,
    textureHeight: REFLECTION_SIZE,
    waterNormals: createRippleNormals(random),
    sunDirection: new Vector3(0, 1, 0),
    sunColor: new Color(1, 1, 1),
    waterColor: new Color(0.035, 0.045, 0.03),
    distortionScale: 2.4,
    fog: true,
  });
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((area.east + area.west) / 2, waterLevel, (area.north + area.south) / 2);
  const uniform = (name: string) => {
    const found = mesh.material.uniforms[name];
    if (found === undefined) throw new Error(`Water uniform ${name} is missing`);
    return found;
  };
  if (water.look === "lake") shadeAsLake(mesh.material, water, { ...shore, waterLevel, random });
  else shadeAsRiver(mesh.material, water, random);
  return {
    mesh,
    setSun: ({ direction, color, bodyLight }) => {
      (uniform("sunDirection").value as Vector3).copy(direction);
      (uniform("sunColor").value as Color).copy(color);
      (uniform("uBodyLight").value as Color).copy(bodyLight);
    },
    advance: (seconds) => {
      uniform("time").value = (uniform("time").value as number) + seconds * 0.5;
    },
  };
}
