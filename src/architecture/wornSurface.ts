import { Color } from "three";
import type { MeshStandardMaterial } from "three";

export type Wear = Readonly<{ key: string; amount: number; stain: number; tone: string; roughness: string }>;

const PLACE_IN_VERTEX = `
  vWornSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vWornFace = normalize(mat3(modelMatrix) * objectNormal);
`;
const VARYINGS = "varying vec3 vWornSpot;\nvarying vec3 vWornFace;\n";
const NOISE = `
  uniform float uWear;
  uniform vec3 uStain;
  float wornHash(vec2 at) { vec3 p = fract(vec3(at.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float wornNoise(vec2 at) {
    vec2 cell = floor(at);
    vec2 part = fract(at);
    vec2 ease = part * part * (3.0 - 2.0 * part);
    return mix(mix(wornHash(cell), wornHash(cell + vec2(1.0, 0.0)), ease.x), mix(wornHash(cell + vec2(0.0, 1.0)), wornHash(cell + vec2(1.0, 1.0)), ease.x), ease.y);
  }
  float wornNoise3(vec3 at) {
    float layer = floor(at.y);
    float ease = smoothstep(0.0, 1.0, at.y - layer);
    return mix(wornNoise(at.xz + layer * 17.3), wornNoise(at.xz + (layer + 1.0) * 17.3), ease);
  }
  float wornCloud(vec3 at) { return wornNoise3(at) * 0.55 + wornNoise3(at * 2.7 + 9.1) * 0.3 + wornNoise3(at * 7.3 + 4.7) * 0.15; }
  float wornVisible(float frequency) { return 1.0 - smoothstep(0.25, 0.9, frequency); }
`;
const PLACE_ON_FACE = `
  vec3 wornFace = normalize(vWornFace);
  bool isFlat = abs(wornFace.y) > 0.7;
  vec2 wornSide = isFlat ? vec2(1.0, 0.0) : normalize(vec2(-wornFace.z, wornFace.x));
  vec2 worn = vec2(dot(vWornSpot.xz, wornSide), isFlat ? vWornSpot.z : vWornSpot.y);
  float wornBlotch = wornCloud(vWornSpot * 0.9);
  float wornStreak = smoothstep(0.5, 0.8, wornNoise3(vWornSpot * vec3(4.0, 0.22, 4.0)) * 0.6 + wornNoise3(vWornSpot * vec3(15.0, 0.5, 15.0) + 3.0) * 0.4);
`;

export function wearOff<Surface extends MeshStandardMaterial>(material: Surface, { key, amount, stain, tone, roughness }: Wear): Surface {
  const uniforms = { uWear: { value: amount }, uStain: { value: new Color(stain) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VARYINGS}`).replace("#include <project_vertex>", `#include <project_vertex>\n${PLACE_IN_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VARYINGS}${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${PLACE_ON_FACE}${tone}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${roughness}\nroughnessFactor = clamp(roughnessFactor, 0.03, 1.0);`);
  };
  material.customProgramCacheKey = () => `worn ${key}`;
  return material;
}
