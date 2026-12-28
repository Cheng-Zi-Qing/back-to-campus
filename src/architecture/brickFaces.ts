import type { Texture } from "three";

type Shown = { value: Texture | null };

const SCAN = { courses: 14, bricks: 5, topJoint: 0.0071, inset: [0.013, 0.01] } as const;
const JOINTS = { even: [0.0883, 0.297, 0.502, 0.68, 0.888, 1.0883], odd: [0.19, 0.395, 0.572, 0.777, 0.979, 1.19] } as const;
const MEAN_FACE = [0.1518, 0.0808, 0.0649] as const;
const FACE_BESIDE_WHOLE = 1.141;
const WHOLE_BRICK_LEVEL = 6;
const RELIEF = 0.8;

export const brickFaces: Readonly<{ brickFaceColor: Shown; brickFaceRelief: Shown }> = { brickFaceColor: { value: null }, brickFaceRelief: { value: null } };

export function showBrickFaces({ color, normal }: Readonly<{ color: Texture; normal: Texture }>): void {
  brickFaces.brickFaceColor.value = color;
  brickFaces.brickFaceRelief.value = normal;
}

const floats = (values: readonly number[]): string => values.map((value) => value.toFixed(4)).join(", ");

export const FACES_DECLARED = /* glsl */ `
uniform sampler2D brickFaceColor;
uniform sampler2D brickFaceRelief;
uniform float brickOddFaces;
uniform float brickFaceDepth;
const float brickEvenJoints[${SCAN.bricks + 1}] = float[${SCAN.bricks + 1}](${floats(JOINTS.even)});
const float brickOddJoints[${SCAN.bricks + 1}] = float[${SCAN.bricks + 1}](${floats(JOINTS.odd)});
const vec3 brickLuminance = vec3(0.2126, 0.7152, 0.0722);
struct BrickFace { vec3 shade; vec2 slope; };
BrickFace brickFaceAt(vec2 cell, vec2 spot, vec2 across, vec2 up) {
  int along = int(brickHash(cell + vec2(17.0, 43.0)) * ${SCAN.bricks.toFixed(1)});
  float course = floor(brickHash(cell + vec2(71.0, 29.0)) * ${SCAN.courses.toFixed(1)});
  bool isOdd = mod(course, 2.0) > 0.5;
  float left = isOdd ? brickOddJoints[along] : brickEvenJoints[along];
  float right = isOdd ? brickOddJoints[along + 1] : brickEvenJoints[along + 1];
  float top = 1.0 - ${SCAN.topJoint} - course / ${SCAN.courses.toFixed(1)};
  float bottom = top - 1.0 / ${SCAN.courses.toFixed(1)};
  vec2 at = mix(vec2(left, bottom) + vec2(${floats(SCAN.inset)}), vec2(right, top) - vec2(${floats(SCAN.inset)}), spot);
  vec3 color = textureGrad(brickFaceColor, at, across, up).rgb;
  if (color.r < 0.002) return BrickFace(vec3(1.0), vec2(0.0));
  vec3 whole = textureLod(brickFaceColor, 0.5 * vec2(left + right, bottom + top), ${WHOLE_BRICK_LEVEL.toFixed(1)}).rgb;
  vec3 shade = color / vec3(${floats(MEAN_FACE)});
  vec3 light = vec3(${FACE_BESIDE_WHOLE} * dot(color, brickLuminance) / dot(whole, brickLuminance));
  shade = mix(vec3(1.0), mix(light, shade, brickOddFaces), brickFaceDepth);
  vec3 facing = textureGrad(brickFaceRelief, at, across, up).xyz * 2.0 - 1.0;
  return BrickFace(shade, -${RELIEF} * brickFaceDepth * facing.xy / max(facing.z, 0.3));
}
`;
