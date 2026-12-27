import { Color, DataTexture, LinearFilter, PlaneGeometry, RedFormat, Vector3, Vector4 } from "three";
import type { Texture } from "three";
import { Water } from "three/addons/objects/Water.js";
import type { Random } from "../random";
import { createRippleNormals } from "../sunset/river";
import type { HeightGrid } from "./heightGrid";
import { shadeAsLake } from "./lakeSurface";
import { measureSkyline, sunReach } from "./sunOnWater";
import type { Skyline } from "./sunOnWater";
import { shadeAsRiver } from "./riverSurface";
import type { MapSummary } from "./mapPackage";

const EXTENT_BEYOND_MAP = 1500;
const REFLECTION_SIZE = 1024;
const SHADOW_MAP_IS_ENOUGH_ABOVE = 0.5;
const SUN_EVERYWHERE = { pixels: Uint8Array.of(255), columns: 1, rows: 1 } as const;

export type WaterSun = Readonly<{ direction: Vector3; color: Color; bodyLight: Color; bleach: number }>;
export type WaterSurface = Readonly<{ mesh: Water; wash: Vector4; setSun: (sun: WaterSun) => void; advance: (seconds: number) => void }>;

export type Shore = Readonly<{ terrain: HeightGrid; surfaces: Texture }>;

export function createWaterSurface(summary: MapSummary, shore: Shore, random: Random): WaterSurface {
  const { areaMeters: area, waterLevel, water } = summary;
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
  let skyline: Skyline | undefined;
  const reaches = new Map<string, DataTexture>();
  const reachOfSun = (sun: Vector3): DataTexture => {
    const known = reaches.get(sun.toArray().join());
    if (known !== undefined) return known;
    const reach = sun.y > SHADOW_MAP_IS_ENOUGH_ABOVE ? grayTexture(SUN_EVERYWHERE.pixels, SUN_EVERYWHERE) : grayTexture(sunReach((skyline ??= measureSkyline(summary, shore.terrain)), sun, waterLevel), skyline);
    reaches.set(sun.toArray().join(), reach);
    return reach;
  };
  (uniform("uSunArea").value as Vector4).set(area.west, area.north, area.east - area.west, area.south - area.north);
  return {
    mesh,
    wash: uniform("uWash").value as Vector4,
    setSun: ({ direction, color, bodyLight, bleach }) => {
      uniform("uSunReach").value = reachOfSun(direction);
      uniform("uBleach").value = bleach;
      (uniform("sunDirection").value as Vector3).copy(direction);
      (uniform("sunColor").value as Color).copy(color);
      (uniform("uBodyLight").value as Color).copy(bodyLight);
    },
    advance: (seconds) => {
      uniform("time").value = (uniform("time").value as number) + seconds * 0.5;
    },
  };
}

function grayTexture(pixels: Uint8Array<ArrayBuffer>, { columns, rows }: Pick<Skyline, "columns" | "rows">): DataTexture {
  const texture = new DataTexture(pixels, columns, rows, RedFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
