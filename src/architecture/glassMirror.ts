import { DataTexture, FloatType, RedFormat, SRGBColorSpace, Vector4 } from "three";
import type { Texture, WebGLProgramParametersWithUniforms } from "three";

type Area = Readonly<{ west: number; east: number; north: number; south: number }>;
export type Surroundings = Readonly<{ area: Area; columns: number; rows: number; tops: Float32Array<ArrayBuffer>; colors: Uint8Array<ArrayBuffer> }>;
export type GlassMirror = Readonly<{ addTo: (shader: Pick<WebGLProgramParametersWithUniforms, "uniforms" | "fragmentShader">) => void }>;

const SKY_AT_FULL_STRENGTH = 2;
const ROOM_BY_DAY = 0.07;
const WALL_WITH_ITS_WINDOWS = 0.7;
const CLEAR_OF_OWN_WALL = 3;
const STEPS = 28;

const asVector = ({ west, east, north, south }: Area): Vector4 => new Vector4(west, north, east - west, south - north);

const DECLARED = /* glsl */ `#include <common>
uniform sampler2D mirrorTops;
uniform sampler2D mirrorColors;
uniform sampler2D mirrorAerial;
uniform vec4 mirrorArea;
uniform vec4 mirrorAerialArea;
float mirrorTopAt(vec2 spot) { return textureLod(mirrorTops, (spot - mirrorArea.xy) / mirrorArea.zw, 0.0).r; }
`;

const MIRRORED = /* glsl */ `#include <lights_fragment_maps>
#if !defined( DRAWN ) && defined( USE_ENVMAP ) && NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0
{
  radiance *= ${SKY_AT_FULL_STRENGTH.toFixed(1)};
  vec3 daylightIn = getHemisphereLightIrradiance(hemisphereLights[0], geometryNormal) + getIBLIrradiance(geometryNormal);
  reflectedLight.indirectDiffuse += ${ROOM_BY_DAY} * mix(0.35, 2.6, dice.z * dice.z) * mix(1.4, 0.6, inside.y) * daylightIn * RECIPROCAL_PI;
  vec3 mirrorRay = (vec4(reflect(-geometryViewDir, geometryNormal), 0.0) * viewMatrix).xyz;
  vec3 mirrorOut = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
  vec3 mirrorStart = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + ${CLEAR_OF_OWN_WALL.toFixed(1)} * mirrorOut;
  float mirrorFar = 0.0, mirrorNear = 0.0;
  bool mirrorHit = false;
  for (int go = 0; go < ${STEPS}; go++) {
    mirrorNear = mirrorFar;
    mirrorFar = mirrorFar * 1.17 + 1.2;
    vec3 at = mirrorStart + mirrorRay * mirrorFar;
    if (at.y < mirrorTopAt(at.xz)) { mirrorHit = true; break; }
  }
  if (mirrorHit) {
    for (int halve = 0; halve < 6; halve++) {
      float middle = 0.5 * (mirrorNear + mirrorFar);
      vec3 at = mirrorStart + mirrorRay * middle;
      if (at.y < mirrorTopAt(at.xz)) mirrorFar = middle; else mirrorNear = middle;
    }
    vec3 at = mirrorStart + mirrorRay * mirrorFar;
    float top = mirrorTopAt(at.xz);
    vec4 stands = textureLod(mirrorColors, (at.xz - mirrorArea.xy) / mirrorArea.zw, 0.0);
    bool isSide = stands.a > 0.5 && top - at.y > 0.4;
    vec2 aerialSpot = (at.xz - mirrorAerialArea.xy) / mirrorAerialArea.zw;
    vec3 paint = isSide ? stands.rgb * ${WALL_WITH_ITS_WINDOWS} : textureLod(mirrorAerial, vec2(aerialSpot.x, 1.0 - aerialSpot.y), clamp(log2(0.004 * mirrorFar / max(0.05, -mirrorRay.y)), 0.0, 6.0)).rgb;
    vec3 facing = isSide ? normalize(vec3(-mirrorRay.x, 0.3, -mirrorRay.z)) : vec3(0.0, 1.0, 0.0);
    vec3 facingSeen = (viewMatrix * vec4(facing, 0.0)).xyz;
    vec3 towardSun = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
    float isSunlit = 1.0;
    vec3 shadeStart = at + facing * ${CLEAR_OF_OWN_WALL.toFixed(1)};
    for (int go = 1; go <= 8; go++) {
      vec3 spot = shadeStart + towardSun * float(go * go) * 1.6;
      if (spot.y < mirrorTopAt(spot.xz)) { isSunlit = 0.0; break; }
    }
    vec3 lightOnIt = getHemisphereLightIrradiance(hemisphereLights[0], facingSeen) + getIBLIrradiance(facingSeen);
    #pragma unroll_loop_start
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      lightOnIt += isSunlit * directionalLights[i].color * max(0.0, dot(directionalLights[i].direction, facingSeen));
    }
    #pragma unroll_loop_end
    radiance = paint * lightOnIt * RECIPROCAL_PI;
  }
}
#endif
`;

export function createGlassMirror({ area, columns, rows, tops, colors }: Surroundings, aerial: Readonly<{ picture: Texture; area: Area }>): GlassMirror {
  const heights = new DataTexture(tops, columns, rows, RedFormat, FloatType);
  const paints = new DataTexture(colors, columns, rows);
  paints.colorSpace = SRGBColorSpace;
  heights.needsUpdate = true;
  paints.needsUpdate = true;
  const uniforms = { mirrorTops: { value: heights }, mirrorColors: { value: paints }, mirrorAerial: { value: aerial.picture }, mirrorArea: { value: asVector(area) }, mirrorAerialArea: { value: asVector(aerial.area) } };
  return {
    addTo: (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", DECLARED).replace("#include <lights_fragment_maps>", MIRRORED);
    },
  };
}
