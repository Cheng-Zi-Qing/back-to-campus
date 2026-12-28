import { Float32BufferAttribute, Mesh, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from "three";
import type { BufferGeometry, ColorRepresentation, Texture } from "three";
import { drawTexture } from "../campus/canvasTextures";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Area as MapArea } from "../world/mapPackage";
import type { HeightAt } from "../world/streets/drape";
import { courtRing, toCourt } from "./courtMarks";
import type { CourtMark, CourtPlace, CourtSize } from "./courtMarks";
import { paintCourt } from "./courtPainter";
import { drapedGeometry } from "./drapedBed";
import type { PlanPoint } from "./parts";

export type CourtPicture = Readonly<{ size: CourtSize; ground: string; marks: readonly CourtMark[]; pixelsPerMeter: number }>;
export type CourtSheet = Readonly<{ place: CourtPlace; size: CourtSize; heightAt: HeightAt; lift: number; within?: MapArea }>;

const GRAIN = { pixels: 512, meters: 1.2, grains: 46_000, shade: 70 } as const;
const WEAR_METERS = 13;
const SLOPE_REACH = 3;
const MIDDLE_GRAY = 128;
const COURT_SPOT = "varying vec2 vCourtSpot;";

export function pictureOfCourt({ size, ground, marks, pixelsPerMeter }: CourtPicture): Texture {
  const texture = drawTexture(Math.round(size.long * pixelsPerMeter), Math.round(size.wide * pixelsPerMeter), (brush) => paintCourt(brush, size, { ground, marks, pixelsPerMeter }));
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

export function smoothlyDraped(bed: Readonly<{ outline: readonly PlanPoint[]; heightAt: HeightAt; lift: number }>): BufferGeometry {
  const geometry = drapedGeometry(bed);
  const position = geometry.getAttribute("position");
  const slope = (x: number, z: number, [east, south]: readonly [number, number]): number => (bed.heightAt(x + east, z + south) - bed.heightAt(x - east, z - south)) / (2 * SLOPE_REACH);
  const normals = Array.from({ length: position.count }, (_, corner) => {
    const [x, z] = [position.getX(corner), position.getZ(corner)];
    return new Vector3(-slope(x, z, [SLOPE_REACH, 0]), 1, -slope(x, z, [0, SLOPE_REACH])).normalize().toArray();
  });
  return geometry.setAttribute("normal", new Float32BufferAttribute(normals.flat(), 3));
}

export function sheetGeometry({ place, size, heightAt, lift, within }: CourtSheet): BufferGeometry {
  const ring = courtRing(place, size).map(([x, z]) => ({ x, z }));
  const geometry = smoothlyDraped({ outline: within === undefined ? ring : clippedTo(within, ring), heightAt, lift });
  const position = geometry.getAttribute("position");
  const uvs = Array.from({ length: position.count }, (_, corner) => {
    const [along, across] = toCourt(place, [position.getX(corner), position.getZ(corner)]);
    return [0.5 + along / size.long, 0.5 - across / size.wide];
  });
  return geometry.setAttribute("uv", new Float32BufferAttribute(uvs.flat(), 2));
}

export function clippedTo({ west, east, north, south }: MapArea, outline: readonly PlanPoint[]): readonly PlanPoint[] {
  const cuts: readonly ((spot: PlanPoint) => number)[] = [({ x }) => x - west, ({ x }) => east - x, ({ z }) => z - north, ({ z }) => south - z];
  return cuts.reduce<readonly PlanPoint[]>((ring, inside) => ring.flatMap((spot, index) => {
    const before = ring.at(index - 1) ?? spot;
    const [now, then] = [inside(spot), inside(before)];
    const share = then / (then - now);
    const crossing = { x: before.x + (spot.x - before.x) * share, z: before.z + (spot.z - before.z) * share };
    if (now >= 0) return then >= 0 ? [spot] : [crossing, spot];
    return then > 0 ? [crossing] : [];
  }), outline);
}

export function layCourt(sheet: CourtSheet, material: MeshStandardMaterial): Mesh {
  const mesh = new Mesh(sheetGeometry(sheet), material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createCourtGrain(random: Random): Texture {
  const { pixels, grains, shade } = GRAIN;
  const texture = drawTexture(pixels, pixels, (brush) => {
    brush.fillStyle = `rgb(${MIDDLE_GRAY} ${MIDDLE_GRAY} ${MIDDLE_GRAY})`;
    brush.fillRect(0, 0, pixels, pixels);
    for (let grain = 0; grain < grains; grain++) {
      const level = Math.round(MIDDLE_GRAY + randomBetween(random, -shade, shade));
      brush.fillStyle = `rgb(${level} ${level} ${level})`;
      brush.fillRect(Math.floor(random() * pixels), Math.floor(random() * pixels), random() < 0.3 ? 2 : 1, random() < 0.3 ? 2 : 1);
    }
  });
  texture.colorSpace = NoColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 16;
  return texture;
}

type CourtPaint = Readonly<{ map?: Texture; color?: ColorRepresentation; wear: number }>;

export function createCourtMaterial(grain: Texture, { wear, ...paint }: CourtPaint): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ ...paint, roughness: 0.88 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCourtGrain: { value: grain }, uCourtWear: { value: new Vector2(0.95, wear) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${COURT_SPOT}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCourtSpot = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COURT_SPOT}\nuniform sampler2D uCourtGrain;\nuniform vec2 uCourtWear;\n${WEAR_GLSL}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${GRAIN_GLSL}`);
  };
  return material;
}

const WEAR_GLSL = /* glsl */ `float courtCorner(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
float courtPatch(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 part = smoothstep(0.0, 1.0, fract(spot));
  return mix(mix(courtCorner(cell), courtCorner(cell + vec2(1.0, 0.0)), part.x), mix(courtCorner(cell + vec2(0.0, 1.0)), courtCorner(cell + 1.0), part.x), part.y);
}`;
const GRAIN_GLSL = /* glsl */ `float courtWear = 0.6 * courtPatch(vCourtSpot * 3.0 / ${WEAR_METERS.toFixed(1)}) + 0.4 * courtPatch(vCourtSpot * 11.0 / ${WEAR_METERS.toFixed(1)});
diffuseColor.rgb *= 1.0 + uCourtWear.x * (texture2D(uCourtGrain, vCourtSpot / ${GRAIN.meters.toFixed(1)}).g - 0.5) - uCourtWear.y * courtWear;`;
