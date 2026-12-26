import { BRICK_ROAD_GLSL } from "./brickRoads";
import { PAVING_LAY_GLSL, SLAB_METERS } from "./pavingLay";
export const NOISE_GLSL = /* glsl */ `
  float spotHash(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }

  float spotNoise(vec2 spot) {
    vec2 cell = floor(spot);
    vec2 share = fract(spot);
    share = share * share * (3.0 - 2.0 * share);
    vec2 top = vec2(spotHash(cell), spotHash(cell + vec2(1.0, 0.0)));
    vec2 bottom = vec2(spotHash(cell + vec2(0.0, 1.0)), spotHash(cell + 1.0));
    vec2 across = mix(top, bottom, share.y);
    return mix(across.x, across.y, share.x);
  }

  float octave(vec2 spot, float perMeter, float pixel) {
    float seen = 1.0 - smoothstep(0.3, 0.9, pixel * perMeter);
    if (seen <= 0.0) return 0.0;
    return (spotNoise(spot * perMeter) - 0.5) * seen;
  }
`;

export const LAWN_TONE_GLSL = /* glsl */ `
  const float MOWN_STRIPE = 0.12;
  const vec2 MOWN_SEEN_FLAT = vec2(0.25, 0.8);
  const vec3 LAWN_IN_AERIAL = vec3(0.19, 0.2, 0.13);
  const vec3 LIGHT_OF = vec3(0.2126, 0.7152, 0.0722);
  const vec2 LAWN_TINT_RANGE = vec2(0.75, 1.25);
  const float LAWN_TINT_SHARE = 0.7;
  float lawnDrift(vec2 spot) {
    return spotNoise(spot / 5.3) * 0.6 + spotNoise(spot.yx / 1.9 + 17.0) * 0.4;
  }

  vec3 lawnTone(vec2 spot) {
    float drift = lawnDrift(spot);
    float wide = spotNoise(spot / 19.0 + 5.0);
    vec3 tone = mix(vec3(0.9, 0.96, 0.86), vec3(1.11, 1.05, 1.08), smoothstep(0.25, 0.75, drift));
    return tone * mix(vec3(0.96, 0.985, 0.95), vec3(1.07, 1.03, 1.1), smoothstep(0.3, 0.7, wide));
  }

  float mowing(vec2 spot, vec3 fromEye) {
    float wobble = (spotNoise(spot / 9.0) - 0.5) * 1.2;
    float stripe = smoothstep(-0.6, 0.6, sin(spot.y * 2.0944 + wobble)) - 0.5;
    float seenFlat = 1.0 - smoothstep(MOWN_SEEN_FLAT.x, MOWN_SEEN_FLAT.y, abs(normalize(fromEye).y));
    return 1.0 + stripe * MOWN_STRIPE * seenFlat * normalize(fromEye.xz + 0.001).x;
  }

  vec3 lawnTint(vec3 aerialSoft) {
    float lighter = dot(aerialSoft, LIGHT_OF) / dot(LAWN_IN_AERIAL, LIGHT_OF);
    return vec3(mix(1.0, clamp(lighter, LAWN_TINT_RANGE.x, LAWN_TINT_RANGE.y), LAWN_TINT_SHARE));
  }
`;

export const PAVING_RELIEF_GLSL = /* glsl */ `
  const float SLAB_METERS = ${SLAB_METERS.toFixed(1)};
  ${PAVING_LAY_GLSL}
  ${BRICK_ROAD_GLSL}
  const float PATCH_CELL_METERS = 17.0;

  float slabEdge(vec2 spot) {
    vec2 fromMiddle = abs(fract(laidSpot(spot) / SLAB_METERS) - 0.5) * SLAB_METERS;
    return SLAB_METERS * 0.5 - max(fromMiddle.x, fromMiddle.y);
  }

  vec2 slabOf(vec2 spot) {
    return floor(laidSpot(spot) / SLAB_METERS);
  }

  float lawnHeight(vec2 spot, float pixel) {
    return octave(spot, 1.3, pixel) * 0.05 + octave(spot, 4.1, pixel) * 0.05 + octave(spot, 13.0, pixel) * 0.04;
  }

  float asphaltHeight(vec2 spot, float pixel, float isBrick) {
    return isBrick > 0.5 ? brickHeight(spot, pixel) : octave(spot, 0.7, pixel) * 0.035 + octave(spot, 26.0, pixel) * 0.006 + octave(spot, 105.0, pixel) * 0.0045 + octave(spot, 150.0, pixel) * 0.003;
  }

  float slabHeight(vec2 spot, float pixel) {
    float groove = 0.011 * (1.0 - smoothstep(0.004, 0.022, slabEdge(spot)));
    float broom = octave(spot * vec2(1.0, 0.05), 130.0, pixel) * 0.0016;
    return octave(spot, 2.3, pixel) * 0.006 + octave(spot, 95.0, pixel) * 0.0016 + broom - groove * (1.0 - smoothstep(0.01, 0.05, pixel));
  }

  vec2 slabTilt(vec2 spot) {
    vec2 slab = slabOf(spot);
    return (vec2(spotHash(slab), spotHash(slab + 71.0)) - 0.5) * 0.05;
  }

  float repairPatch(vec2 spot) {
    vec2 cell = floor(spot / PATCH_CELL_METERS);
    vec2 middle = (cell + 0.3 + 0.4 * vec2(spotHash(cell + 3.0), spotHash(cell + 9.0))) * PATCH_CELL_METERS;
    vec2 halfSize = vec2(0.7, 1.0) + 1.6 * vec2(spotHash(cell + 21.0), spotHash(cell + 33.0));
    vec2 beyond = abs(spot - middle) - halfSize;
    return spotHash(cell + 50.0) < 0.3 ? max(beyond.x, beyond.y) : 1.0;
  }
`;
