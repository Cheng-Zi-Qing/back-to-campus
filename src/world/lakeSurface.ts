import { Color, DataTexture, LinearFilter, RGFormat, Vector4 } from "three";
import type { ShaderMaterial, Texture } from "three";
import type { Random } from "../random";
import type { HeightGrid } from "./heightGrid";
import { waveAngles, WIND_TOWARD } from "../atmosphere/prevailingWind";
import type { MapSummary } from "./mapPackage";
import { shadeWater } from "./waterShading";
import type { ShaderEdit } from "./waterShading";
import { findOpenWater, measureShoreDistance } from "./shoreDistance";

export type LakeBed = Readonly<{ terrain: HeightGrid; surfaces: Texture; waterLevel: number; random: Random }>;
export type LakeLook = Extract<MapSummary["water"], { look: "lake" }>;

const FARTHEST_METERS = 255;
const OPEN_WATER = { openMeters: 200, channelHalfWidth: 8 } as const;
export const LAKE_WAVES_TOWARD = [WIND_TOWARD - 0.1, WIND_TOWARD + 0.35, WIND_TOWARD - 0.35, WIND_TOWARD + 0.1] as const;
const WAVE_ANGLES = waveAngles(LAKE_WAVES_TOWARD);
const LAKE_HEADER = /* glsl */ `
  uniform sampler2D uShoreMap, uSurfacesMap;
  uniform vec4 uShoreArea;
  uniform vec3 uShallow, uMiddle, uDeep;

  float shoreMeters( vec2 spot ) {
    float stored = texture2D( uShoreMap, ( spot - uShoreArea.xy ) / uShoreArea.zw ).r;
    return stored * stored * ${FARTHEST_METERS.toFixed(1)};
  }

  vec4 lakeWaves( vec2 spot ) {
    float gusts = texture2D( normalSampler, spot / 173.0 + time * vec2( 0.004, 0.002 ) ).x + texture2D( normalSampler, spot.yx / 71.0 + time * 0.003 ).y;
    float breeze = mix( 0.6, 1.15, smoothstep( 0.75, 1.25, gusts ) );
    float sheltered = mix( 0.45, 1.0, texture2D( uShoreMap, ( spot - uShoreArea.xy ) / uShoreArea.zw ).g );
    vec3 waves = waveLayer( spot, vec3( 53.0, ${WAVE_ANGLES[0]}, 0.04 ), 5.6 ) + waveLayer( spot, vec3( 17.0, ${WAVE_ANGLES[1]}, 0.1 ), 3.1 ) + waveLayer( spot, vec3( 6.7, ${WAVE_ANGLES[2]}, 0.14 * breeze ), 1.7 ) + waveLayer( spot, vec3( 2.3, ${WAVE_ANGLES[3]}, 0.1 * breeze ), 0.9 );
    waves *= sheltered;
    return vec4( normalize( vec3( -waves.x, 1.0, -waves.y ) ), waves.z );
  }

  float sunSide( vec3 eyeDirection ) {
    float towardSun = dot( normalize( -eyeDirection.xz + 0.0001 ), normalize( sunDirection.xz + 0.0001 ) );
    return mix( 1.12, 0.32, smoothstep( -0.4, 0.9, towardSun ) );
  }

  vec3 lakeBody( vec2 spot, float offshore, float away ) {
    float patches = texture2D( normalSampler, spot / 610.0 ).x + texture2D( normalSampler, spot.yx / 270.0 ).y - 1.0;
    float reach = offshore * ( 1.0 + patches * 0.9 );
    vec3 body = mix( uShallow, uMiddle, smoothstep( 0.0, 32.0, reach ) );
    return mix( body, uDeep, max( 0.35 * smoothstep( 110.0, 255.0, reach ), 0.9 * smoothstep( 22.0, 150.0, away * ( 1.0 + patches ) / max( 2.0, eye.y - worldPosition.y ) ) ) );
  }

  vec2 cellSpot( vec2 cell ) {
    return fract( sin( vec2( dot( cell, vec2( 127.1, 311.7 ) ), dot( cell, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 );
  }

  vec2 stones( vec2 spot, float size ) {
    vec2 home = floor( spot / size );
    vec2 best = vec2( 9.0, 0.0 );
    for ( int row = -1; row <= 1; row ++ ) {
      for ( int column = -1; column <= 1; column ++ ) {
        vec2 cell = home + vec2( float( column ), float( row ) );
        vec2 traits = cellSpot( cell + 17.0 );
        vec2 apart = ( spot / size - cell - 0.2 - 0.6 * cellSpot( cell ) ) * vec2( 1.0 + traits.x * 0.7, 1.7 - traits.x * 0.7 );
        float gap = length( apart ) / ( 0.32 + 0.3 * traits.y );
        if ( gap < best.x ) best = vec2( gap, traits.x );
      }
    }
    return best;
  }

  vec3 lakeBed( vec2 spot, float offshore ) {
    vec2 mapUv = ( spot - uShoreArea.xy ) / uShoreArea.zw;
    float isBeach = smoothstep( 0.46, 0.56, texture2D( uSurfacesMap, vec2( mapUv.x, 1.0 - mapUv.y ) ).g );
    float drift = texture2D( normalSampler, spot / 9.0 ).x + texture2D( normalSampler, spot.yx / 3.7 ).y - 1.0;
    float ridges = sin( ( spot.x * 0.9 + spot.y * 0.3 + drift * 1.6 ) * 24.0 );
    vec3 bed = vec3( 0.42, 0.37, 0.25 ) * ( 1.0 + drift * 0.6 + ridges * 0.07 );
    vec2 boulder = stones( spot, 0.95 );
    vec2 pebble = stones( spot + 40.0, 0.34 );
    float rocky = ( 1.0 - isBeach ) * ( 1.0 - smoothstep( 2.0, 9.0, offshore + drift * 6.0 ) );
    vec3 stoneTone = mix( vec3( 0.2, 0.17, 0.12 ), vec3( 0.42, 0.38, 0.3 ), pebble.y ) * ( 1.15 - 0.5 * pebble.x );
    bed = mix( bed, stoneTone, ( 1.0 - smoothstep( 0.85, 1.0, pebble.x ) ) * rocky );
    vec3 boulderTone = mix( vec3( 0.22, 0.18, 0.13 ), vec3( 0.46, 0.4, 0.3 ), boulder.y ) * ( 1.2 - 0.6 * boulder.x );
    bed *= 1.0 - 0.45 * rocky * ( 1.0 - smoothstep( 0.95, 1.35, boulder.x ) );
    bed = mix( bed, boulderTone, ( 1.0 - smoothstep( 0.9, 1.0, boulder.x ) ) * rocky );
    float net = texture2D( normalSampler, spot / 7.0 + time * vec2( 0.021, 0.013 ) ).x + texture2D( normalSampler, spot.yx / 6.1 - time * vec2( 0.016, 0.024 ) ).x - 1.0;
    float light = pow( 1.0 - min( 1.0, abs( net ) * 9.0 ), 3.0 );
    return bed * ( 0.85 + light * 0.9 );
  }

  vec3 seeThrough( vec3 body, vec3 surfaceNormal, vec3 eyeDirection, vec2 spot, float offshore, float away ) {
    float depth = min( 1.6, offshore * 0.09 + 0.05 );
    float clarity = exp( -depth * 1.5 / max( 0.35, eyeDirection.y ) ) * ( 1.0 - smoothstep( 25.0, 70.0, away ) );
    if ( clarity < 0.02 ) return body;
    vec2 sunk = spot - eyeDirection.xz / max( 0.5, eyeDirection.y + 0.4 ) * depth + surfaceNormal.xz * depth * 0.9;
    vec3 bed = lakeBed( sunk, offshore ) * mix( vec3( 1.0 ), vec3( 0.55, 0.95, 0.85 ), min( 1.0, depth ) );
    return mix( body, bed, clarity );
  }

  float openness( vec2 spot ) {
    return smoothstep( 0.1, 0.4, texture2D( uShoreMap, ( spot - uShoreArea.xy ) / uShoreArea.zw ).g );
  }

  float surf( vec2 spot, float offshore ) {
    if ( offshore > 4.0 ) return 0.0;
    float torn = texture2D( normalSampler, spot / 2.3 ).x + texture2D( normalSampler, spot.yx / 0.9 + time * 0.02 ).y - 1.0;
    float wash = 0.9 + 0.5 * sin( time * 1.3 + texture2D( normalSampler, spot / 31.0 ).x * 25.0 );
    float line = 1.0 - smoothstep( 0.0, 0.5, abs( offshore - wash - torn * 1.6 ) );
    return line * smoothstep( -0.12, 0.2, torn + 0.08 ) * openness( spot );
  }
`;

const LAKE_SHADING: readonly ShaderEdit[] = [
  ["vec4 noise = getNoise( worldPosition.xz * size );", "float away = distance( eye, worldPosition.xyz );\nfloat offshore = shoreMeters( worldPosition.xz );"],
  ["vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );", "vec4 waves = lakeWaves( worldPosition.xz );\nvec3 surfaceNormal = waves.xyz;"],
  ["sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );", "sunLight( surfaceNormal, eyeDirection, 320.0, 5.0, 0.5, diffuseLight, specularLight );"],
  ["float theta = max( dot( eyeDirection, surfaceNormal ), 0.0 );", "float theta = max( dot( eyeDirection, surfaceNormal ), 0.0 );\ntheta = mix( max( theta, 0.1 ), 0.14 + 0.86 * theta, smoothstep( 8.0, 120.0, away ) );"],
  ["vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );", "distortion.y = min( distortion.y, eyeDirection.y * 0.5 );\nvec3 reflectionSample = roughReflection( mirrorCoord.xy / mirrorCoord.w + distortion, vec2( 0.002, 0.008 ) * ( 1.0 - 0.6 * smoothstep( 10.0, 150.0, away ) ) );"],
  ["float reflectance = 0.02 + 0.98 * ( oneMinusTheta2 * oneMinusTheta2 * oneMinusTheta );", "float reflectance = min( 0.62, 0.02 + 0.98 * ( oneMinusTheta2 * oneMinusTheta2 * oneMinusTheta ) );"],
  ["vec3 scatter = theta * waterColor;", "vec3 scatter = seeThrough( lakeBody( worldPosition.xz, offshore, away ) * sunSide( eyeDirection ), surfaceNormal, eyeDirection, worldPosition.xz, offshore, away ) * uBodyLight * clamp( 0.9 + waves.w * 1.3, 0.6, 1.5 );"],
  ["( diffuseLight * 0.3 + scatter ) * shadowMask", "scatter * mix( 0.6, 1.0, shadowMask )"],
  ["vec3 outgoingLight = albedo;", "vec3 outgoingLight = mix( albedo, uBodyLight * 0.75, surf( worldPosition.xz, offshore ) * 0.8 );"],
];

export function shadeAsLake(material: ShaderMaterial, look: LakeLook, { terrain, surfaces, waterLevel, random }: LakeBed): void {
  const { west, east, north, south } = terrain.area;
  shadeWater(material, { header: LAKE_HEADER, edits: LAKE_SHADING, random, uniforms: {
    uShoreMap: { value: shoreTexture(terrain, waterLevel) },
    uSurfacesMap: { value: surfaces },
    uShoreArea: { value: new Vector4(west, north, east - west, south - north) },
    uShallow: { value: new Color(look.shallow) },
    uMiddle: { value: new Color(look.middle) },
    uDeep: { value: new Color(look.deep) },
  } });
}

function shoreTexture(terrain: HeightGrid, waterLevel: number): DataTexture {
  const shore = measureShoreDistance(terrain, waterLevel, FARTHEST_METERS);
  const open = findOpenWater(shore, OPEN_WATER);
  const pixels = new Uint8Array(shore.meters.length * 2);
  shore.meters.forEach((meter, index) => pixels.set([Math.round(Math.sqrt(meter / FARTHEST_METERS) * 255), (open[index] ?? 0) * 255], index * 2));
  const texture = new DataTexture(pixels, shore.columns, shore.rows, RGFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
