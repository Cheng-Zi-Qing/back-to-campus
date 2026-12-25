import { Color } from "three";
import type { ShaderMaterial } from "three";
import type { Random } from "../random";
import { waveAngles, WIND_TOWARD } from "../atmosphere/prevailingWind";
import type { MapSummary } from "./mapPackage";
import { shadeWater } from "./waterShading";
import type { ShaderEdit } from "./waterShading";

export type RiverLook = Extract<MapSummary["water"], { look: "river" }>;

export const RIVER_WAVES_TOWARD = [WIND_TOWARD - 0.1, WIND_TOWARD + 0.45, WIND_TOWARD - 0.35] as const;
const WAVE_ANGLES = waveAngles(RIVER_WAVES_TOWARD);
const EVEN_BODY = { darkest: "0.42", lightest: "0.58" } as const;
const RIVER_HEADER = /* glsl */ `
  uniform vec3 uSilt, uShade;

  float ruffled( vec2 spot ) {
    float breath = texture2D( normalSampler, spot / vec2( 210.0, 95.0 ) + time * vec2( 0.002, 0.004 ) ).x + texture2D( normalSampler, spot.yx / 57.0 + time * 0.003 ).y;
    return smoothstep( 0.85, 1.25, breath );
  }

  vec4 riverWaves( vec2 spot, float wind ) {
    vec3 waves = waveLayer( spot, vec3( 41.0, ${WAVE_ANGLES[0]}, 0.012 ), 0.9 ) + waveLayer( spot, vec3( 11.0, ${WAVE_ANGLES[1]}, mix( 0.012, 0.035, wind ) ), 0.7 ) + waveLayer( spot, vec3( 3.1, ${WAVE_ANGLES[2]}, mix( 0.006, 0.06, wind ) ), 0.45 );
    return vec4( normalize( vec3( -waves.x, 1.0, -waves.y ) ), waves.z );
  }

  vec3 riverBody( vec2 spot ) {
    float silt = texture2D( normalSampler, spot / vec2( 60.0, 190.0 ) ).x + texture2D( normalSampler, spot.yx / 33.0 ).y;
    return mix( uShade, uSilt, mix( ${EVEN_BODY.darkest}, ${EVEN_BODY.lightest}, smoothstep( 0.7, 1.3, silt ) ) );
  }
`;

const RIVER_SHADING: readonly ShaderEdit[] = [
  ["vec4 noise = getNoise( worldPosition.xz * size );", "float away = distance( eye, worldPosition.xyz );\nfloat wind = ruffled( worldPosition.xz );"],
  ["vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );", "vec4 waves = riverWaves( worldPosition.xz, wind );\nvec3 surfaceNormal = waves.xyz;"],
  ["sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );", "sunLight( surfaceNormal, eyeDirection, 260.0, 3.0, 0.5, diffuseLight, specularLight );"],
  ["vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );", "vec3 reflectionSample = roughReflection( mirrorCoord.xy / mirrorCoord.w + distortion, vec2( 0.0012, mix( 0.004, 0.02, wind ) ) );"],
  ["float theta = max( dot( eyeDirection, surfaceNormal ), 0.0 );", "float theta = max( dot( eyeDirection, surfaceNormal ), 0.0 );\ntheta = mix( theta, 0.1 + 0.9 * theta, wind );"],
  ["vec3 scatter = theta * waterColor;", "vec3 scatter = riverBody( worldPosition.xz ) * pow( uBodyLight, vec3( 1.7 ) ) * clamp( 1.0 + waves.w * 1.5, 0.8, 1.25 );"],
  ["( diffuseLight * 0.3 + scatter ) * shadowMask", "scatter * mix( 0.6, 1.0, shadowMask )"],
];

export function shadeAsRiver(material: ShaderMaterial, look: RiverLook, random: Random): void {
  shadeWater(material, { header: RIVER_HEADER, edits: RIVER_SHADING, random, uniforms: { uSilt: { value: new Color(look.silt) }, uShade: { value: new Color(look.shade) } } });
}
