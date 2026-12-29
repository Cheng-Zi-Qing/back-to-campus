import { BufferGeometry, InstancedBufferAttribute, MeshStandardMaterial, ShaderChunk } from "three";
import type { Texture } from "three";
import type { Random } from "../random";

export type TreeBark = Readonly<{ rounds: number; around: number; up: number; shade: number }>;

const TILE_METERS = 1.5;
const WITHOUT_KNOTS = { from: 0.215, to: 0.455 } as const;
const STRIP_SHARE = WITHOUT_KNOTS.to - WITHOUT_KNOTS.from;
const STRIP_METERS = STRIP_SHARE * TILE_METERS;
const SHADES_APART = 0.14;
const GRAIN_WINDS = 0.2;
const EDGES_WAVE = 0.07;
const STRIPS_APART = 0.618;
const BROAD = { level: 7, whole: 10, evenedOut: 0.85 } as const;
const DEEPER = 1.35;
const COLOR_KEPT = 0.25;
const RELIEF = 1.5;
const glsl = (value: number): string => value.toFixed(4);

export function barkOfTree({ girth, random }: Readonly<{ girth: number; random: Random }>): TreeBark {
  return { rounds: Math.max(1, Math.round(girth / STRIP_METERS)), around: random(), up: random(), shade: 1 + (random() - 0.5) * 2 * SHADES_APART };
}

export function wearingBark(shape: BufferGeometry, barks: readonly TreeBark[]): BufferGeometry {
  const worn = new BufferGeometry().setIndex(shape.getIndex());
  for (const [name, attribute] of Object.entries(shape.attributes)) worn.setAttribute(name, attribute);
  return worn.setAttribute("treeBark", new InstancedBufferAttribute(new Float32Array(barks.flatMap(({ rounds, around, up, shade }) => [rounds, around, up, shade])), 4));
}

const LAID_GLSL = /* glsl */ `
  #include <uv_vertex>
  float upright = step(0.5, stem.y);
  float rounds = max(1.0, floor(treeBark.x * stem.x + 0.5));
  float rises = mix(uv.y * treeBark.x * ${glsl(STRIP_METERS / TILE_METERS)}, (modelMatrix * instanceMatrix * vec4(position, 1.0)).y / ${glsl(TILE_METERS)}, upright);
  vec2 laid = vec2(uv.x * rounds + treeBark.y + rises * ${glsl(GRAIN_WINDS)} + ${glsl(EDGES_WAVE)} * sin(rises * 9.0 + treeBark.z * 40.0), rises + treeBark.z);
  vBarkLaid = laid;
  vBarkRounds = rounds;
  vBarkShade = treeBark.w;
`;

const SPOT_GLSL = /* glsl */ `
  #include <uv_pars_fragment>
  varying vec2 vBarkLaid;
  varying float vBarkShade;
  varying float vBarkRounds;
  vec2 barkSpot() {
    float strip = mod(floor(vBarkLaid.x), floor(vBarkRounds + 0.5));
    return vec2(${glsl(WITHOUT_KNOTS.from)} + fract(vBarkLaid.x) * ${glsl(STRIP_SHARE)}, vBarkLaid.y + strip * ${glsl(STRIPS_APART)});
  }
  vec4 barkAt(sampler2D picture) {
    vec2 size = vec2(${glsl(STRIP_SHARE)}, 1.0);
    return textureGrad(picture, barkSpot(), dFdx(vBarkLaid) * size, dFdy(vBarkLaid) * size);
  }
  #define vMapUv barkSpot()
  #define vNormalMapUv vBarkLaid
`;

const EVENED_GLSL = /* glsl */ `
  vec3 closeUp = barkAt(map).rgb;
  vec3 broad = max(textureLod(map, vMapUv, ${glsl(BROAD.level)}).rgb, vec3(0.01));
  vec3 whole = textureLod(map, vMapUv, ${glsl(BROAD.whole)}).rgb;
  const vec3 LIGHTNESS = vec3(0.2126, 0.7152, 0.0722);
  float height = dot(closeUp, LIGHTNESS) / dot(broad, LIGHTNESS);
  vec3 relief = pow(height, ${glsl(DEEPER)}) * mix(vec3(1.0), closeUp / broad / height, ${glsl(COLOR_KEPT)});
  diffuseColor.rgb *= relief * mix(broad, whole, ${glsl(BROAD.evenedOut)}) * vBarkShade;
`;

export function createBarkMaterial({ color, normal, rough }: Readonly<{ color: Texture; normal: Texture; rough: Texture }>): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: rough });
  material.normalScale.setScalar(RELIEF);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 treeBark;\nattribute vec2 stem;\nvarying vec2 vBarkLaid;\nvarying float vBarkShade;\nvarying float vBarkRounds;").replace("#include <uv_vertex>", LAID_GLSL);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <uv_pars_fragment>", SPOT_GLSL)
      .replace("#include <map_fragment>", EVENED_GLSL)
      .replace("#include <normal_fragment_maps>", ShaderChunk.normal_fragment_maps.replaceAll("texture2D( normalMap, vNormalMapUv )", "barkAt(normalMap)"))
      .replace("#include <roughnessmap_fragment>", ShaderChunk.roughnessmap_fragment.replaceAll("texture2D( roughnessMap, vRoughnessMapUv )", "barkAt(roughnessMap)"));
  };
  material.customProgramCacheKey = () => "bark on trees";
  return material;
}
