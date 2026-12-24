import type { IUniform } from "three";
import { InvariantError } from "../invariant";

type ShaderParts = Readonly<{ vertexShader: string; fragmentShader: string; uniforms: Readonly<Record<string, IUniform>> }>;
type ShaderEdit = readonly [from: string, to: string];

const VERTEX_EDITS: readonly ShaderEdit[] = [
  ["#include <common>", "#include <common>\nvarying vec3 vStone;\nvarying float vAbove;\nuniform float uWaterLevel;"],
  ["#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
  mat4 placedStone = modelMatrix;
  #ifdef USE_INSTANCING
    placedStone = modelMatrix * instanceMatrix;
  #endif
  vec3 stoneSize = vec3(length(placedStone[0].xyz), length(placedStone[1].xyz), length(placedStone[2].xyz));
  vStone = position * stoneSize + fract(placedStone[3].xyz * 0.37) * 40.0;
  vAbove = (placedStone * vec4(position, 1.0)).y - uWaterLevel;`],
];
const STONE_HEADER = /* glsl */ `#include <common>
  varying vec3 vStone;
  varying float vAbove;

  float stoneHash(vec3 cell) {
    vec3 mixed = fract(cell * 0.1031);
    mixed += dot(mixed, mixed.zyx + 31.32);
    return fract((mixed.x + mixed.y) * mixed.z);
  }

  float stoneNoise(vec3 spot) {
    vec3 cell = floor(spot);
    vec3 share = fract(spot);
    share = share * share * (3.0 - 2.0 * share);
    vec4 low = vec4(stoneHash(cell), stoneHash(cell + vec3(1, 0, 0)), stoneHash(cell + vec3(0, 1, 0)), stoneHash(cell + vec3(1, 1, 0)));
    vec4 high = vec4(stoneHash(cell + vec3(0, 0, 1)), stoneHash(cell + vec3(1, 0, 1)), stoneHash(cell + vec3(0, 1, 1)), stoneHash(cell + vec3(1, 1, 1)));
    vec4 across = mix(low, high, share.z);
    vec2 up = mix(across.xz, across.yw, share.x);
    return mix(up.x, up.y, share.y);
  }

  float stoneOctave(vec3 spot, float perMeter, float pixel) {
    return (stoneNoise(spot * perMeter) - 0.5) * (1.0 - smoothstep(0.35, 0.95, pixel * perMeter));
  }

  vec4 stoneRelief(vec3 spot, float pixel) {
    float lumps = stoneOctave(spot, 9.0, pixel);
    float beds = stoneOctave(spot * vec3(0.25, 1.0, 0.25), 46.0, pixel);
    float pits = min(0.0, stoneOctave(spot, 85.0, pixel) + 0.2);
    float grain = stoneOctave(spot, 31.0, pixel) * 0.7 + stoneOctave(spot, 72.0, pixel) + stoneOctave(spot, 170.0, pixel);
    return vec4(lumps, beds, pits, grain);
  }
`;
const FRAGMENT_EDITS: readonly ShaderEdit[] = [
  ["#include <common>", STONE_HEADER],
  ["#include <map_fragment>", /* glsl */ `#include <map_fragment>
  float stonePixel = length(fwidth(vStone));
  vec4 relief = stoneRelief(vStone, stonePixel);
  float soaked = 1.0 - smoothstep(0.16, 0.42, vAbove + relief.x * 0.18);
  diffuseColor.rgb *= 1.0 + relief.x * 0.15 + relief.y * 0.24 + relief.z * 0.8 + relief.w * 0.5;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.44, 0.4), soaked);`],
  ["#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.38, soaked);"],
  ["#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
  float carved = relief.x * 0.03 + relief.y * 0.007 + relief.z * 0.006 + relief.w * 0.005;
  vec3 alongX = dFdx(-vViewPosition);
  vec3 alongY = dFdy(-vViewPosition);
  vec3 sideX = cross(alongY, normal);
  vec3 sideY = cross(normal, alongX);
  float facing = dot(alongX, sideX);
  vec3 lean = sign(facing) * (dFdx(carved) * sideX + dFdy(carved) * sideY);
  normal = normalize(abs(facing) * normal - lean);`],
];

export function shadeAsStone({ vertexShader, fragmentShader, uniforms }: ShaderParts, waterLevel: number): ShaderParts {
  return { vertexShader: applyEdits(vertexShader, VERTEX_EDITS), fragmentShader: applyEdits(fragmentShader, FRAGMENT_EDITS), uniforms: { ...uniforms, uWaterLevel: { value: waterLevel } } };
}

function applyEdits(source: string, edits: readonly ShaderEdit[]): string {
  return edits.reduce((shader, [from, to]) => {
    if (!shader.includes(from)) throw new InvariantError(`Stone shader no longer contains: ${from}`);
    return shader.replace(from, to);
  }, source);
}
