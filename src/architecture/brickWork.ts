import { Color, DoubleSide, MeshStandardMaterial, Vector2, Vector4 } from "three";
import type { WebGLProgramParametersWithUniforms } from "three";
import { brickFaces, FACES_DECLARED } from "./brickFaces";

export type BrickTone = Readonly<{ color: number; share: number }>;
export type BrickBond = "running" | "english";
export type BrickLook = Readonly<{ tones: readonly BrickTone[]; mortar: number; brick?: Readonly<{ length: number; course: number }>; joint?: number; oddFaces?: number; faceDepth?: number; bond?: BrickBond }>;

export const MODULAR_BRICK = { length: 0.2032, course: 0.0677 } as const;
export const MOST_TONES = 6;
const JOINT_METERS = 0.01;
const DRAWN_HINT = 0.3;
const JOINT_DEPTH_METERS = 0.004;
const RAGGED_METERS = 0.0035;
const ROUGHNESS = 0.92;
const EVENED_OUT_OVER = 5;
const UPRIGHTS_BESIDE_RUNNING: Readonly<Record<BrickBond, number>> = { running: 1, english: 1.5 };

const DECLARED = /* glsl */ `#include <common>
uniform vec4 brickTones[${MOST_TONES}];
uniform vec3 brickMean;
uniform vec3 brickMortar;
uniform vec2 brickSize;
uniform vec2 brickJoint;
uniform float brickHeaders;
float brickHash(vec2 cell) {
  uint mixed = uint(int(cell.x)) * 0x9E3779B1u ^ uint(int(cell.y)) * 0x85EBCA77u;
  mixed = (mixed ^ (mixed >> 15)) * 0x2C1B3C6Du;
  mixed = (mixed ^ (mixed >> 12)) * 0x297A2D39u;
  return float((mixed ^ (mixed >> 15)) >> 8) / 16777216.0;
}
float brickNoise(vec2 at) {
  vec2 cell = floor(at), part = smoothstep(0.0, 1.0, fract(at));
  return mix(mix(brickHash(cell), brickHash(cell + vec2(1.0, 0.0)), part.x), mix(brickHash(cell + vec2(0.0, 1.0)), brickHash(cell + 1.0), part.x), part.y);
}
float brickAlongIn(float along, float course) { return along + mod(course, 2.0) * (0.5 + brickHeaders * along); }
float brickShorterIn(float course) { return 1.0 + mod(course, 2.0) * brickHeaders; }
vec3 brickToneIn(float along, float course) {
  float pick = brickHash(vec2(floor(brickAlongIn(along, course)), course));
  vec3 tone = brickTones[0].rgb;
  for (int i = 1; i < ${MOST_TONES}; i++) if (pick > brickTones[i].a) tone = brickTones[i].rgb;
  return tone;
}
vec3 brickToneAt(vec2 wall, float seen) {
  float evened = seen * ${EVENED_OUT_OVER.toFixed(1)};
  float high = clamp(evened, 0.02, 2.0);
  float course = floor(wall.y), part = wall.y - course;
  float below = max(0.0, 0.5 * high - part), above = max(0.0, 0.5 * high - (1.0 - part));
  vec3 tone = brickToneIn(wall.x, course) * (high - below - above);
  if (below > 0.0) tone += brickToneIn(wall.x, course - 1.0) * below;
  if (above > 0.0) tone += brickToneIn(wall.x, course + 1.0) * above;
  return mix(brickMean, tone / high, min(1.0, 2.0 / evened));
}
float jointsUpTo(float at, float wide) { return floor(at) * wide + min(fract(at), wide); }
float jointShare(float at, float wide, float seen) {
  float from = at + 0.5 * wide - 0.5 * seen;
  return (jointsUpTo(from + seen, wide) - jointsUpTo(from, wide)) / seen;
}
float uprightShareIn(float along, float course, float seen) {
  float shorter = brickShorterIn(course);
  return jointShare(brickAlongIn(along, course), brickJoint.x * shorter, seen * shorter);
}
${FACES_DECLARED}`;

const LAID = /* glsl */ `
vec2 brickWall = vUv / brickSize;
vec2 brickSeen = max(fwidth(brickWall), vec2(1e-3));
vec2 brickSlope = vec2(0.0);
#ifndef DRAWN
float brickNear = 1.0 - smoothstep(0.03, 0.2, brickSeen.x);
vec2 brickRagged = vec2(brickNoise(vUv * 70.0), brickNoise(vUv * 70.0 + 57.0)) - 0.5 + 0.6 * (vec2(brickNoise(vUv * 190.0), brickNoise(vUv * 190.0 + 23.0)) - 0.5);
brickWall += brickNear * ${RAGGED_METERS} * brickRagged / brickSize;
#endif
float brickCourse = floor(brickWall.y);
float uprightHere = uprightShareIn(brickWall.x, brickCourse, brickSeen.x);
float uprightBoth = 0.5 * (uprightShareIn(brickWall.x, 0.0, brickSeen.x) + uprightShareIn(brickWall.x, 1.0, brickSeen.x));
float brickUpright = mix(uprightHere, uprightBoth, smoothstep(0.4, 1.4, brickSeen.y));
float brickMortarShare = 1.0 - (1.0 - brickUpright) * (1.0 - jointShare(brickWall.y, brickJoint.y, brickSeen.y));
vec3 brickTone = brickToneAt(brickWall, max(brickSeen.x, brickSeen.y));
#ifdef DRAWN
vec3 brickFlat = mix(brickMean, brickMortar, brickJoint.x * (1.0 + 0.5 * brickHeaders) + brickJoint.y);
vec3 brickLaid = mix(brickFlat, mix(brickTone, brickMortar, brickMortarShare), ${DRAWN_HINT});
#else
vec3 brickPaste = brickMortar;
vec2 brickAcross = dFdx(vUv), brickUp = dFdy(vUv);
if (brickNear > 0.0) {
  float along = brickAlongIn(brickWall.x, brickCourse), shorter = brickShorterIn(brickCourse);
  vec2 cell = vec2(floor(along), brickCourse), joint = brickJoint * vec2(shorter, 1.0);
  vec2 spot = clamp((vec2(fract(along), fract(brickWall.y)) - 0.5 * joint) / (1.0 - joint), 0.0, 1.0) / vec2(shorter, 1.0);
  BrickFace face = brickFaceAt(cell, spot, brickAcross, brickUp);
  brickTone *= mix(vec3(1.0), face.shade, brickNear);
  brickSlope = face.slope * brickNear * (1.0 - brickMortarShare);
  brickPaste *= 1.0 + brickNear * (0.3 * (brickNoise(vUv * 330.0) - 0.5) + 0.25 * (brickNoise(vUv * 120.0) - 0.5));
}
vec3 brickLaid = mix(brickTone, brickPaste, brickMortarShare);
brickLaid *= 1.0 + 0.05 * (brickNoise(vUv * vec2(0.7, 0.35)) - 0.5);
#endif
diffuseColor.rgb *= brickLaid;
`;

const RECESSED = /* glsl */ `#include <normal_fragment_maps>
#ifndef DRAWN
{
  float recessed = -${JOINT_DEPTH_METERS} * brickMortarShare * (1.0 - smoothstep(0.02, 0.09, brickSeen.x));
  vec3 across = dFdx(-vViewPosition), up = dFdy(-vViewPosition);
  vec3 one = cross(up, normal), other = cross(normal, across);
  float turned = dot(across, one) * faceDirection;
  vec3 slope = sign(turned) * ((dFdx(recessed) + dot(brickSlope, dFdx(vUv))) * one + (dFdy(recessed) + dot(brickSlope, dFdy(vUv))) * other);
  normal = normalize(abs(turned) * normal - slope);
}
#endif
`;

const linear = (color: number): readonly [number, number, number] => {
  const { r, g, b } = new Color(color);
  return [r, g, b];
};

export function tonesOf(tones: readonly BrickTone[]): Readonly<{ steps: readonly Vector4[]; mean: Color }> {
  if (tones.length === 0 || tones.length > MOST_TONES) throw new Error(`brickWork.tones: one to ${MOST_TONES} tones, not ${tones.length}`);
  const total = tones.reduce((sum, { share }) => sum + share, 0);
  const startOf = (index: number): number => tones.slice(0, index).reduce((sum, { share }) => sum + share, 0) / total;
  const steps = Array.from({ length: MOST_TONES }, (_, index) => {
    const tone = tones[index];
    return tone === undefined ? new Vector4(0, 0, 0, 2) : new Vector4(...linear(tone.color), startOf(index));
  });
  const mean = tones.reduce((sum, { color, share }) => {
    const [r, g, b] = linear(color);
    return sum.add(new Color(r, g, b).multiplyScalar(share / total));
  }, new Color(0, 0, 0));
  return { steps, mean };
}

export function evenColorOf({ tones, mortar, brick = MODULAR_BRICK, joint = JOINT_METERS, bond = "running" }: BrickLook): Color {
  const bricks = (1 - (UPRIGHTS_BESIDE_RUNNING[bond] * joint) / brick.length) * (1 - joint / brick.course);
  return tonesOf(tones).mean.lerp(new Color(mortar), 1 - bricks);
}

export class BrickWork extends MeshStandardMaterial {
  look: BrickLook;

  constructor(look: BrickLook) {
    super({ roughness: ROUGHNESS, side: DoubleSide });
    this.look = look;
    this.defines = { ...this.defines, USE_UV: "" };
  }

  override copy(source: this): this {
    super.copy(source);
    this.look = source.look;
    this.defines = { ...this.defines, USE_UV: "" };
    return this;
  }

  override clone(): this {
    return new BrickWork(this.look).copy(this) as this;
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    const { tones, mortar, brick = MODULAR_BRICK, joint = JOINT_METERS, oddFaces = 1, faceDepth = 1, bond = "running" } = this.look;
    const { steps, mean } = tonesOf(tones);
    Object.assign(shader.uniforms, brickFaces, {
      brickTones: { value: steps },
      brickOddFaces: { value: oddFaces },
      brickFaceDepth: { value: faceDepth },
      brickHeaders: { value: bond === "english" ? 1 : 0 },
      brickMean: { value: mean },
      brickMortar: { value: new Color(mortar) },
      brickSize: { value: new Vector2(brick.length, brick.course) },
      brickJoint: { value: new Vector2(joint / brick.length, joint / brick.course) },
    });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", DECLARED)
      .replace("#include <map_fragment>", LAID)
      .replace("#include <normal_fragment_maps>", RECESSED);
  }

  override customProgramCacheKey(): string {
    return "brick-work";
  }
}
