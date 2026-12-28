import { Color, Float32BufferAttribute, MeshStandardMaterial } from "three";
import type { BufferGeometry } from "three";

export const WORN = "aWorn";
const KINDS = { skin: [0, 0, 0], shoe: [0.25, 0, 0], print: [0.4, 1, 0], shirt: [1, 1, 0], sleeve: [1, 0.8, 0], shorts: [0.85, 0.75, 1], knit: [1, 0, 0] } as const satisfies Readonly<Record<string, readonly [weave: number, creases: number, striped: number]>>;
export type Kind = keyof typeof KINDS;

export function worn(kind: Kind, part: BufferGeometry): BufferGeometry {
  const { count } = part.getAttribute("position");
  return part.setAttribute(WORN, new Float32BufferAttribute(Array.from({ length: count }, () => KINDS[kind]).flat(), 3));
}

const STRIPE = { half: 0.034, beyond: 0.15 } as const;
const PASSED_ON = "varying vec3 vRest;\nvarying vec3 vWorn;";
const CREASES = /* glsl */ `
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
}
float creaseOf(float noise) {
  float off = (noise - 0.5) / 0.17;
  return exp(-off * off);
}
float creasesAt(vec3 rest) {
  vec3 at = rest + 0.035 * vec3(wornNoise(rest * 8.0), wornNoise(rest * 8.0 + 17.0), wornNoise(rest * 8.0 + 41.0));
  float hanging = creaseOf(wornNoise(vec3(at.x * 13.0, at.y * 4.0, at.z * 13.0)));
  float pulled = creaseOf(wornNoise(vec3(at.x * 7.0 + at.y * 15.0, at.y * 5.0 - at.x * 9.0, at.z * 9.0) + 7.0));
  float small = wornNoise(at * vec3(34.0, 20.0, 34.0) + 3.0);
  return 0.0075 * hanging + 0.006 * pulled + 0.0016 * small;
}`;
const TILTED = /* glsl */ `
if (vWorn.y > 0.0) {
  vec3 besideX = dFdx(vRest);
  vec3 besideY = dFdy(vRest);
  vec2 rises = vec2(creasesAt(vRest + besideX), creasesAt(vRest + besideY)) - depthOfCreases;
  vec3 alongX = dFdx(-vViewPosition);
  vec3 alongY = dFdy(-vViewPosition);
  vec3 acrossX = cross(alongY, normal);
  vec3 acrossY = cross(normal, alongX);
  float area = dot(alongX, acrossX) * faceDirection;
  normal = normalize(abs(area) * normal - vWorn.y * sign(area) * (rises.x * acrossX + rises.y * acrossY));
}`;
const COLORED = /* glsl */ `
float depthOfCreases = vWorn.y > 0.0 ? creasesAt(vRest) : 0.0;
float threadSeen = 1.0 - smoothstep(0.0004, 0.0016, length(fwidth(vRest)));
float thread = sin(vRest.y * 3900.0) * sin((vRest.x + vRest.z) * 3100.0);
float blotches = wornNoise(vRest * 55.0) - 0.5;
diffuseColor.rgb *= 1.0 + 0.09 * thread * threadSeen * vWorn.x;
diffuseColor.rgb *= mix(vec3(1.0) + blotches * vec3(0.05, 0.1, 0.1), vec3(1.0), step(0.1, vWorn.x));
diffuseColor.rgb *= mix(1.0, 0.74 + 0.26 * smoothstep(0.001, 0.009, depthOfCreases), vWorn.y);`;
const STRIPED = /* glsl */ `
float beyondStripe = abs(vRest.z) - ${STRIPE.half.toFixed(4)};
float stripeEdge = max(fwidth(vRest.z), 0.0004);
diffuseColor.rgb *= mix(vec3(1.0), stripeDye, step(0.5, vWorn.z) * step(${STRIPE.beyond.toFixed(4)}, abs(vRest.x)) * (1.0 - smoothstep(-stripeEdge, stripeEdge, beyondStripe)));`;
const FUZZ = /* glsl */ `
float turnedAway = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
diffuseColor.rgb += vWorn.x * 0.05 * pow(turnedAway, 3.0) * (vec3(0.35) + diffuseColor.rgb);`;

export function wornMaterial({ shorts, side }: Readonly<{ shorts: number; side: number }>): MeshStandardMaterial {
  const [ground, dyed] = [new Color(shorts), new Color(side)];
  const stripeDye = new Color(dyed.r / Math.max(ground.r, 1e-3), dyed.g / Math.max(ground.g, 1e-3), dyed.b / Math.max(ground.b, 1e-3));
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["stripeDye"] = { value: stripeDye };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 ${WORN};\n${PASSED_ON}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = position;\nvWorn = ${WORN};`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec3 stripeDye;\n${PASSED_ON}\n${CREASES}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${STRIPED}\n${COLORED}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.56, 0.94, vWorn.x);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${TILTED}\n${FUZZ}`);
  };
  return material;
}
