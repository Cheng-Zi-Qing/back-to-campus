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
    return (spotNoise(spot * perMeter) - 0.5) * (1.0 - smoothstep(0.3, 0.9, pixel * perMeter));
  }
`;

export const LAWN_TONE_GLSL = /* glsl */ `
  float lawnDrift(vec2 spot) {
    return spotNoise(spot / 5.3) * 0.6 + spotNoise(spot.yx / 1.9 + 17.0) * 0.4;
  }

  vec3 lawnTone(vec2 spot) {
    float drift = lawnDrift(spot);
    float wide = spotNoise(spot / 19.0 + 5.0);
    vec3 tone = mix(vec3(0.8, 0.92, 0.72), vec3(1.22, 1.1, 1.16), smoothstep(0.25, 0.75, drift));
    return tone * mix(vec3(0.92, 0.97, 0.9), vec3(1.14, 1.06, 1.2), smoothstep(0.3, 0.7, wide));
  }

  float mowing(vec2 spot, vec2 eye) {
    float wobble = (spotNoise(spot / 9.0) - 0.5) * 1.2;
    float stripe = smoothstep(-0.6, 0.6, sin(spot.y * 2.0944 + wobble)) - 0.5;
    return 1.0 + stripe * 0.3 * normalize(spot - eye + 0.001).x;
  }
`;

export const PAVING_RELIEF_GLSL = /* glsl */ `
  const float SLAB_METERS = ${SLAB_METERS.toFixed(1)};
  ${PAVING_LAY_GLSL}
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

  float asphaltHeight(vec2 spot, float pixel) {
    return octave(spot, 0.7, pixel) * 0.035 + octave(spot, 26.0, pixel) * 0.006 + octave(spot, 105.0, pixel) * 0.0045 + octave(spot, 150.0, pixel) * 0.003;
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
