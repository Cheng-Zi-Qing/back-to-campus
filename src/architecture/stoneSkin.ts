import { Vector4 } from "three";
import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from "three";

const YELLOW_LEFT = 0.55;
const STAINS = {
  poured: { cloud: 0.16, run: 0.16, mottle: 0.26, pits: 0.5 },
  dressed: { cloud: 0.12, run: 0.11, mottle: 0.1, pits: 0 },
} as const;
export type StoneKind = keyof typeof STAINS;

const PLACED = /* glsl */ `#include <common>
varying vec3 vSkinSpot;
varying vec3 vSkinFacing;
`;
const PLACE = /* glsl */ `#include <project_vertex>
vSkinSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
vSkinFacing = mat3(modelMatrix) * objectNormal;
`;
const DECLARED = /* glsl */ `#include <common>
varying vec3 vSkinSpot;
varying vec3 vSkinFacing;
uniform vec4 skinStains;
float skinHash(vec2 cell) {
  uint mixed = uint(int(cell.x)) * 0x9E3779B1u ^ uint(int(cell.y)) * 0x85EBCA77u;
  mixed = (mixed ^ (mixed >> 15)) * 0x2C1B3C6Du;
  mixed = (mixed ^ (mixed >> 12)) * 0x297A2D39u;
  return float((mixed ^ (mixed >> 15)) >> 8) / 16777216.0;
}
float skinNoise(vec2 at) {
  vec2 cell = floor(at), part = smoothstep(0.0, 1.0, fract(at));
  return mix(mix(skinHash(cell), skinHash(cell + vec2(1.0, 0.0)), part.x), mix(skinHash(cell + vec2(0.0, 1.0)), skinHash(cell + 1.0), part.x), part.y);
}
float skinPits(vec2 at, float pixel) {
  vec2 cell = floor(at);
  float pick = skinHash(cell + 101.0);
  float wide = mix(0.07, 0.24, pow(skinHash(cell + 211.0), 2.0));
  vec2 center = vec2(skinHash(cell + 307.0), skinHash(cell + 401.0)) * 0.5 + 0.25;
  vec2 off = (fract(at) - center) * vec2(1.0, mix(0.8, 1.4, skinHash(cell + 503.0)));
  float soft = max(pixel, 0.03);
  return step(0.62, pick) * (1.0 - smoothstep(wide - soft, wide + soft, length(off))) * min(1.0, wide / soft);
}
float skinSeen(float perMeter, float pixel) { return 1.0 - smoothstep(0.3, 1.0, perMeter * pixel); }
`;
const STAINED = /* glsl */ `#include <map_fragment>
#ifndef DRAWN
{
  float light = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 grayer = pow(max(diffuseColor.rgb, vec3(1e-4)) / light, vec3(${YELLOW_LEFT}));
  vec3 skin = grayer * light / dot(grayer, vec3(0.2126, 0.7152, 0.0722));
  vec3 facing = normalize(vSkinFacing);
  bool isLevel = abs(facing.y) > 0.7;
  vec2 along = isLevel ? vec2(1.0, 0.0) : normalize(vec2(-facing.z, facing.x) + 1e-5);
  vec2 wall = vec2(dot(vSkinSpot.xz, along), isLevel ? vSkinSpot.z : vSkinSpot.y);
  float pixel = max(length(dFdx(wall)), length(dFdy(wall)));
  float cloud = skinNoise(wall * vec2(0.45, 0.3)) * 0.6 + skinNoise(wall * vec2(1.3, 0.9) + 31.0) * 0.4 - 0.5;
  float mottle = (skinNoise(wall * vec2(4.3, 3.1) + 7.0) - 0.5) * skinSeen(4.3, pixel) + 0.7 * (skinNoise(wall * vec2(13.0, 9.0) + 3.0) - 0.5) * skinSeen(13.0, pixel);
  float run = isLevel ? 0.0 : smoothstep(0.55, 0.95, skinNoise(vec2(wall.x * 2.6, wall.y * 0.14)) * 0.65 + skinNoise(vec2(wall.x * 8.5, wall.y * 0.35) + 13.0) * 0.35 * skinSeen(8.5, pixel) + 0.12);
  float pit = skinPits(wall * 26.0, pixel * 26.0) * smoothstep(0.25, 0.7, skinNoise(wall * 1.7 + 19.0)) * skinSeen(26.0, pixel);
  float stains = dot(skinStains, vec4(cloud, -run, mottle, -pit));
  diffuseColor.rgb = skin * (1.0 + stains);
}
#endif
`;

function addSkin(shader: WebGLProgramParametersWithUniforms, { cloud, run, mottle, pits }: (typeof STAINS)[StoneKind]): void {
  Object.assign(shader.uniforms, { skinStains: { value: new Vector4(cloud, run, mottle, pits) } });
  shader.vertexShader = shader.vertexShader.replace("#include <common>", PLACED).replace("#include <project_vertex>", PLACE);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", DECLARED).replace("#include <map_fragment>", STAINED);
}

export function withStoneSkin(material: MeshStandardMaterial, kind: StoneKind): MeshStandardMaterial {
  const skinned = material.clone();
  skinned.onBeforeCompile = (shader) => addSkin(shader, STAINS[kind]);
  skinned.customProgramCacheKey = () => "stone-skin";
  return skinned;
}
