import { DoubleSide, FrontSide, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";
import type { Texture } from "three";
import photoStones from "../../factory/blender/photo_stones.json";
import { WEATHERING_GLSL } from "./weathering";

export type ScannedStone = Readonly<{ color: Texture; normal: Texture; rough: Texture; height: Texture; grain: Texture; ooid: Texture; speckle: Texture; photo: Texture }>;
export type GrainControl = Readonly<{ size: { value: number }; depth: { value: number } }>;
export type BakedLight = Readonly<{ bounce: { value: number }; time: { value: number } }>;
type StoneLook = Readonly<{ tint: number; baked: BakedLight | null; grain: GrainControl; hasTones: boolean }>;

const STONE_TILE_METERS = 1.1;

export async function loadScannedStone(): Promise<ScannedStone> {
  const load = async (name: string, isColor: boolean): Promise<Texture> => {
    const texture = await new TextureLoader().loadAsync(`/samples/${name}.${name.endsWith("_packed") && name !== "limestone_packed" ? "png" : "jpg"}`);
    texture.colorSpace = isColor ? SRGBColorSpace : NoColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 16;
    return texture;
  };
  const [color, normal, rough, height, grain, ooid, speckle, photo] = await Promise.all([
    load("stone_color", true), load("stone_normal", false), load("stone_rough", false), load("stone_height", false), load("grain_packed", false), load("ooid_packed", false), load("limestone_packed", false), load("photo_stones", true),
  ]);
  photo.flipY = false;
  photo.needsUpdate = true;
  return { color, normal, rough, height, grain, ooid, speckle, photo };
}

const HEADER_GLSL = /* glsl */ `
  #include <common>
  const float STONE_TILE = ${STONE_TILE_METERS.toFixed(3)};
  const vec3 PHOTO_MEAN = vec3(${photoStones.meanLinear.map((value) => value.toFixed(4)).join(", ")});
  varying vec3 vWeatherSpot;
  varying vec3 vWeatherFacing;
  uniform sampler2D uHeight, uGrain, uOoid, uSpeckle, uPhoto;
  varying vec2 vPhotoUv;
  uniform float uBounce, uSunset, uGrainSize, uGrainDepth;
  vec3 grainLayer(sampler2D layer, vec2 spot, float tile, float turn) {
    float c = cos(turn);
    float s = sin(turn);
    mat2 spin = mat2(c, s, -s, c);
    vec2 at = spin * spot / tile + turn;
    vec3 grit = textureGrad(layer, at, dFdx(spot) * spin / tile, dFdy(spot) * spin / tile).xyz * 2.0 - 1.0;
    return vec3(grit.xy * spin, grit.z);
  }
  vec3 speckleLayer(vec2 spot, float tile, float turn) {
    float c = cos(turn);
    float s = sin(turn);
    mat2 spin = mat2(c, s, -s, c);
    vec3 stored = textureGrad(uSpeckle, spin * spot / tile + turn, dFdx(spot) * spin / tile, dFdy(spot) * spin / tile).rgb;
    return stored * stored * 2.5;
  }
  vec3 speckleAt(vec2 spot, float farDepth) {
    float pixel = max(length(dFdx(spot)), length(dFdy(spot)));
    float level = max(log2(pixel * 700.0 * uGrainSize), log2(0.14 * uGrainSize));
    float octave = floor(level);
    vec3 fine = mix(speckleLayer(spot, exp2(octave), octave * 1.3), speckleLayer(spot, exp2(octave + 1.0), octave * 1.3 + 1.3), level - octave);
    vec3 patches = speckleLayer(spot, 0.9 * uGrainSize, 0.4);
    float nearness = 1.0 / (1.0 + pow(pixel * 700.0, 1.6));
    return pow(max(fine, vec3(0.02)), vec3(mix(farDepth, 0.72, nearness) * uGrainDepth)) * pow(max(patches, vec3(0.02)), vec3(0.03 * uGrainDepth));
  }
  vec3 grainAt(vec2 spot) {
    float pixel = max(length(dFdx(spot)), length(dFdy(spot)));
    float level = max(log2(pixel * 420.0 * uGrainSize), log2(0.22 * uGrainSize));
    float octave = floor(level);
    float share = level - octave;
    vec3 fine = mix(grainLayer(uOoid, spot, exp2(octave), octave * 1.7), grainLayer(uOoid, spot, exp2(octave + 1.0), octave * 1.7 + 1.7), share);
    vec3 middle = grainLayer(uGrain, spot, 1.3 * uGrainSize, 0.6);
    vec3 broad = grainLayer(uGrain, spot, 4.7 * uGrainSize, 2.1);
    float reach = 1.0 / (1.0 + pixel * 220.0);
    return vec3(fine.xy * reach * reach + middle.xy * 0.06, fine.z * mix(0.22, 1.0, reach) + middle.z * 0.06 + broad.z * 0.05);
  }
  ${WEATHERING_GLSL}
`;
const COLOR_GLSL = /* glsl */ `
  vec2 stoneUv = vMapUv;
  vec3 grit = grainAt(stoneUv * STONE_TILE) * uGrainDepth;
  vec3 scan = texture2D(map, stoneUv).rgb / vec3(0.227, 0.158, 0.092);
  float pits = texture2D(uHeight, stoneUv).r;
  float broad = weatherNoise(vWeatherSpot.xy * 0.9 + vWeatherSpot.z) * 0.6 + weatherNoise(vWeatherSpot.zy * 3.1 + vWeatherSpot.x) * 0.4;
  bool isPhotographed = false;
  bool hasTonesHere = false;
  #ifdef USE_COLOR_ALPHA
    hasTonesHere = true;
    isPhotographed = vPhotoUv.x >= 0.0;
  #endif
  if (isPhotographed) {
    diffuseColor.rgb *= textureGrad(uPhoto, vPhotoUv, dFdx(vPhotoUv), dFdy(vPhotoUv)).rgb / PHOTO_MEAN;
  } else {
    diffuseColor.rgb *= mix(vec3(1.0), scan, 0.2) * mix(0.9, 1.06, broad);
    diffuseColor.rgb *= mix(0.97, 1.0, smoothstep(0.5, 0.6, pits));
  }
  #ifdef USE_COLOR_ALPHA
    float crevice = 1.0 - smoothstep(0.02, 0.22, vColor.g);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.3, 0.27, 0.25), crevice * 0.85);
  #endif
  float ledgeBand = smoothstep(4.88, 4.96, vWeatherSpot.y) * (1.0 - smoothstep(5.28, 5.5, vWeatherSpot.y - broad * 0.2));
  float lichen = weatherNoise(vWeatherSpot.xy * 5.0 + vWeatherSpot.z * 5.0) * 0.5 + weatherNoise(vWeatherSpot.xy * 17.0 + vWeatherSpot.z * 17.0) * 0.5;
  if (!hasTonesHere) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.4, 0.38, 0.34), ledgeBand * mix(0.35, 0.95, lichen));
  diffuseColor.rgb *= exp(grit.z * (isPhotographed ? 0.05 : 0.16)) * speckleAt(stoneUv * STONE_TILE, isPhotographed ? 0.03 : 0.16);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.94, 0.8), clamp(-grit.z, 0.0, 1.0) * (isPhotographed ? 0.05 : 0.2));
  float splash = (1.0 - smoothstep(0.0, 0.75, vWeatherSpot.y + broad * 0.35));
  if (!isPhotographed) {
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.57, 0.52), splash * 0.6);
    diffuseColor.rgb = weathered(diffuseColor.rgb, vWeatherSpot, normalize(vWeatherFacing));
  }
`;
const GRAIN_GLSL = /* glsl */ `
  #include <normal_fragment_maps>
  normal = normalize(normal + tbn * vec3(grit.xy * 0.3, 0.0));
`;
const ROUGH_GLSL = /* glsl */ `
  #include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor - grit.z * 0.12, 0.45, 1.0);
`;
const BOUNCE_GLSL = /* glsl */ `
  #include <aomap_fragment>
  #ifdef USE_COLOR_ALPHA
    if (uBounce > 0.0) {
      float openness = mix(0.04, 0.45, vColor.g);
      reflectedLight.indirectDiffuse *= openness;
      reflectedLight.indirectSpecular *= openness * openness;
      vec3 bounceTint = mix(vec3(0.62, 0.53, 0.36), vec3(1.0, 0.58, 0.36), uSunset);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * bounceTint * mix(vColor.b, vColor.a, uSunset) * uBounce;
    }
  #endif
`;

export function createScannedStone({ color, normal, rough, height, grain, ooid, speckle, photo }: ScannedStone, { tint, baked, grain: control, hasTones }: StoneLook): MeshStandardMaterial {
  const own = (texture: Texture): Texture => {
    const copy = texture.clone();
    copy.repeat.setScalar(1 / STONE_TILE_METERS);
    return copy;
  };
  const material = new MeshStandardMaterial({ map: own(color), normalMap: own(normal), roughnessMap: own(rough), color: tint, vertexColors: hasTones, side: hasTones ? FrontSide : DoubleSide });
  material.normalScale.setScalar(0.05);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uHeight: { value: height }, uGrain: { value: grain }, uOoid: { value: ooid }, uSpeckle: { value: speckle }, uPhoto: { value: photo }, uGrainSize: control.size, uGrainDepth: control.depth, uBounce: baked?.bounce ?? { value: 0 }, uSunset: baked?.time ?? { value: 0 } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWeatherSpot;\nvarying vec3 vWeatherFacing;\nvarying vec2 vPhotoUv;${hasTones ? "\nattribute vec2 uv1;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvPhotoUv = ${hasTones ? "uv1" : "vec2(-1.0)"};\nvWeatherSpot = (modelMatrix * vec4(position, 1.0)).xyz;\nvWeatherFacing = mat3(modelMatrix) * normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", HEADER_GLSL)
      .replace("#include <map_fragment>", COLOR_GLSL)
      .replace("#include <color_fragment>", "")
      .replace("#include <roughnessmap_fragment>", ROUGH_GLSL)
      .replace("#include <normal_fragment_maps>", GRAIN_GLSL)
      .replace("#include <aomap_fragment>", BOUNCE_GLSL);
  };
  material.customProgramCacheKey = () => `scanned-stone-${hasTones}`;
  return material;
}
