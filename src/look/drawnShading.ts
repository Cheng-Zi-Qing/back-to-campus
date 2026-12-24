import { ShaderChunk } from "three";
import { InvariantError } from "../invariant";

type ChunkName = "common" | "map_fragment" | "normal_fragment_maps" | "lights_physical_pars_fragment";
type Change = readonly [from: string, to: string];

const CHANGES: Readonly<Record<ChunkName, readonly Change[]>> = {
  common: [["#define PI ", "#define DRAWN\n#define PI "]],
  map_fragment: [[
    "vec4 sampledDiffuseColor = texture2D( map, vMapUv );",
    `#ifdef USE_NORMALMAP
      vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv, 1.6), texture2D(map, vMapUv, 7.0), 0.55);
    #else
      vec4 sampledDiffuseColor = texture2D(map, vMapUv);
    #endif`,
  ]],
  normal_fragment_maps: [["mapN.xy *= normalScale;", "mapN.xy *= normalScale * 0.18;"]],
  lights_physical_pars_fragment: [
    ["float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "float facing = dot(geometryNormal, directLight.direction);\n\tfloat dotNL = mix(saturate(facing), 0.8 * smoothstep(0.04, 0.12, facing) + 0.2 * smoothstep(0.55, 0.62, facing), 0.85);"],
    ["reflectedLight.directSpecular += irradiance * specularBRDF", "reflectedLight.directSpecular += 0.25 * irradiance * specularBRDF"],
  ],
};

export function drawnChunks(chunks: Readonly<Record<ChunkName, string>>): Readonly<Record<ChunkName, string>> {
  const changed = (name: ChunkName): string => CHANGES[name].reduce((code, [from, to]) => {
    if (!code.includes(from)) throw new InvariantError(`shader ${name} no longer contains: ${from}`);
    return code.replace(from, to);
  }, chunks[name]);
  return {
    common: changed("common"),
    map_fragment: changed("map_fragment"),
    normal_fragment_maps: changed("normal_fragment_maps"),
    lights_physical_pars_fragment: changed("lights_physical_pars_fragment"),
  };
}

export function installDrawnShading(): void {
  Object.assign(ShaderChunk, drawnChunks(ShaderChunk));
}
