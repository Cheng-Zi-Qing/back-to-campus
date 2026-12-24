import { DoubleSide, MeshStandardMaterial } from "three";
import type { Surface } from "../../assets/materials/loadSurface";

const SPOT_VERTEX = ["#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xz + position.y;"] as const;
const WEAR_GLSL = /* glsl */ `
  float grain(vec2 p) {
    vec2 cell = floor(p), part = fract(p);
    part = part * part * (3.0 - 2.0 * part);
    vec4 corner = fract(sin(vec4(dot(cell, vec2(12.99, 78.23)), dot(cell + vec2(1, 0), vec2(12.99, 78.23)), dot(cell + vec2(0, 1), vec2(12.99, 78.23)), dot(cell + vec2(1, 1), vec2(12.99, 78.23)))) * 43758.5);
    return mix(mix(corner.x, corner.y, part.x), mix(corner.z, corner.w, part.x), part.y);
  }
`;

type Pour = Readonly<{ tone: number; tint: readonly [number, number, number]; veins: number }>;
const KERB_POUR = { tone: 1.08, tint: [1, 1, 1], veins: 1 } as const;
const glsl = (value: number): string => value.toFixed(3);

export const kerbMaterial = (concrete: Surface): MeshStandardMaterial => concreteMaterial(concrete, KERB_POUR);

export function concreteMaterial({ color, gain, tileMeters }: Surface, { tone, tint, veins }: Pour): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uStone: { value: color }, uStoneGain: { value: gain } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSpot;").replace(...SPOT_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSpot;\nuniform sampler2D uStone;\nuniform vec3 uStoneGain;")
      .replace("#include <map_fragment>", `vec2 spotUv = vSpot / ${glsl(tileMeters)};\ndiffuseColor.rgb = mix(texture2D(uStone, spotUv, 12.0).rgb, texture2D(uStone, spotUv).rgb, ${glsl(veins)}) * uStoneGain * vec3(${tint.map((part) => glsl(part * tone)).join(", ")});\n#ifdef DRAWN\ndiffuseColor.rgb = vec3(0.53, 0.51, 0.45) * ${glsl(tone / KERB_POUR.tone)};\n#endif`);
  };
  material.customProgramCacheKey = () => `concrete ${tone} ${veins}`;
  return material;
}

export function paintMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.75, side: DoubleSide, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSpot;").replace(...SPOT_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vSpot;\n${WEAR_GLSL}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat nearby = 1.0 - smoothstep(8.0, 30.0, length(vViewPosition));\nfloat wear = mix(0.6, grain(vSpot * 70.0) * 0.6 + grain(vSpot * 2.3) * 0.4, nearby);\nif (wear < 0.24) discard;\ndiffuseColor.rgb *= 0.78 + 0.3 * wear;");
  };
  return material;
}

const JOINT_FADE = { from: 25, to: 75 } as const;

export function jointMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.a *= 0.8 * (1.0 - smoothstep(${JOINT_FADE.from}.0, ${JOINT_FADE.to}.0, length(vViewPosition)));`);
  };
  return material;
}
