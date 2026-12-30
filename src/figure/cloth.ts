import { Float32BufferAttribute, MeshStandardMaterial } from "three";
import type { BufferGeometry, DataTexture } from "three";
import { CLOTH_ROW } from "./swungCloth";

export const WORN = "aWorn";
export const BEHIND = "aBehind";
const HUNG = { on: "aHungOn", by: "aHungBy" } as const;
const KINDS = { skin: 0, shoe: 0.25, print: 0.4, draped: 1, shorts: 0.85, knit: 1 } as const satisfies Readonly<Record<string, number>>;
export type Kind = keyof typeof KINDS;

export function worn(kind: Kind, part: BufferGeometry, looks: "out" | "in" = "out"): BufferGeometry {
  const { count } = part.getAttribute("position");
  if (!part.hasAttribute(BEHIND)) part.setAttribute(BEHIND, new Float32BufferAttribute(new Float32Array(count), 1));
  if (!part.hasAttribute(HUNG.on)) for (const name of [HUNG.on, HUNG.by]) part.setAttribute(name, new Float32BufferAttribute(new Float32Array(count * 3), 3));
  return part.setAttribute(WORN, new Float32BufferAttribute(Array.from({ length: count }, () => (looks === "in" ? -KINDS[kind] : KINDS[kind])), 1));
}

export type Held = readonly (readonly [point: number, share: number])[];
export function hungOn(part: BufferGeometry, held: readonly Held[]): BufferGeometry {
  const three = (pick: 0 | 1): readonly number[] => held.flatMap((own) => [0, 1, 2].map((slot) => own[slot]?.[pick] ?? 0));
  return part.setAttribute(HUNG.on, new Float32BufferAttribute(three(0), 3)).setAttribute(HUNG.by, new Float32BufferAttribute(three(1), 3));
}

const DRAWN_BEHIND = /* glsl */ `
vec4 behindIt = vec4(mvPosition.xyz * (1.0 + ${BEHIND} / max(length(mvPosition.xyz), 0.1)), 1.0);
gl_Position = projectionMatrix * behindIt;`;

const PASSED_ON = "varying vec3 vRest;\nvarying float vWorn;";
const NOISE = /* glsl */ `
float wornHash(vec3 cell) {
  vec3 spread = fract(cell * 0.1031);
  spread += dot(spread, spread.zyx + 31.32);
  return fract((spread.x + spread.y) * spread.z);
}
float wornNoise(vec3 at) {
  vec3 cell = floor(at);
  vec3 part = fract(at);
  part = part * part * part * (part * (part * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(wornHash(cell), wornHash(cell + vec3(1, 0, 0)), part.x), mix(wornHash(cell + vec3(0, 1, 0)), wornHash(cell + vec3(1, 1, 0)), part.x), part.y),
    mix(mix(wornHash(cell + vec3(0, 0, 1)), wornHash(cell + vec3(1, 0, 1)), part.x), mix(wornHash(cell + vec3(0, 1, 1)), wornHash(cell + vec3(1, 1, 1)), part.x), part.y), part.z);
}`;
const COLORED = /* glsl */ `
float threadSeen = 1.0 - smoothstep(0.0004, 0.0016, length(fwidth(vRest)));
float thread = sin(vRest.y * 3900.0) * sin((vRest.x + vRest.z) * 3100.0);
float blotches = wornNoise(vRest * 55.0) - 0.5;
diffuseColor.rgb *= 1.0 + 0.09 * thread * threadSeen * vWorn;
diffuseColor.rgb *= mix(vec3(1.0) + blotches * vec3(0.05, 0.1, 0.1), vec3(1.0), step(0.1, vWorn));`;
const FUZZ = /* glsl */ `
float turnedAway = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
diffuseColor.rgb += vWorn * 0.05 * pow(turnedAway, 3.0) * (vec3(0.35) + diffuseColor.rgb);`;

const SWUNG = /* glsl */ `
vec3 swungAway = vec3(0.0);
vec3 swungTilt = vec3(0.0);
int tiltsFrom = textureSize(swungCloth, 0).y / 2;
for (int slot = 0; slot < 3; slot++) {
  if (${HUNG.by}[slot] <= 0.0) continue;
  int point = int(${HUNG.on}[slot] + 0.5);
  ivec2 cell = ivec2(point % ${CLOTH_ROW}, point / ${CLOTH_ROW});
  swungAway += texelFetch(swungCloth, cell, 0).xyz * ${HUNG.by}[slot];
  swungTilt += texelFetch(swungCloth, cell + ivec2(0, tiltsFrom), 0).xyz * ${HUNG.by}[slot];
}
objectNormal = normalize(objectNormal + swungTilt * (${WORN} < 0.0 ? -1.0 : 1.0));`;

export function wornMaterial(swungCloth: DataTexture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["swungCloth"] = { value: swungCloth };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute float ${WORN};\nattribute float ${BEHIND};\nattribute vec3 ${HUNG.on};\nattribute vec3 ${HUNG.by};\nuniform highp sampler2D swungCloth;\n${PASSED_ON}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\ntransformed += swungAway;\nvRest = position;\nvWorn = abs(${WORN});`)
      .replace("#include <project_vertex>", `#include <project_vertex>${DRAWN_BEHIND}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${SWUNG}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${PASSED_ON}\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${COLORED}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.56, 0.94, vWorn);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FUZZ}`);
  };
  return material;
}
