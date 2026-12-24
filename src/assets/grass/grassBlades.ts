import { Color, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, RedFormat, SRGBColorSpace, Vector3, Vector4 } from "three";
import type { Texture } from "three";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import { LAWN_COLORS } from "../materials/catalog";
import type { Rgb } from "../materials/catalog";

const REACH_METERS = 15;
const TUFTS_PER_SQUARE_METER = 125;
const BLADES_PER_TUFT = 5;
const BLADE_HEIGHT = 0.062;

const BLADE_GLSL = /* glsl */ `
  vec2 span = vec2(${REACH_METERS * 2}.0);
  vec2 away = mod(aSpot * span - uEye.xz, span) - span * 0.5;
  vec2 root = uEye.xz + away;
  vec2 areaUv = (root - uArea.xy) / uArea.zw;
  vec3 cover = textureLod(uCoverMap, vec2(areaUv.x, 1.0 - areaUv.y), 0.0).rgb;
  float isLawn = step(max(cover.r, max(cover.g, cover.b)), 0.495) * step(0.0, areaUv.x) * step(areaUv.x, 1.0) * step(0.0, areaUv.y) * step(areaUv.y, 1.0);
  float grown = isLawn * smoothstep(${REACH_METERS}.0, ${REACH_METERS * 0.55}, length(away)) * aGrowth.x;
  float turn = aGrowth.y * 6.2831853;
  vec3 blade = vec3(position.x * cos(turn) - position.z * sin(turn), position.y, position.x * sin(turn) + position.z * cos(turn));
  float sway = sin(uWind * 1.7 + root.x * 0.9 + root.y * 0.6) * 0.012 * blade.y / ${BLADE_HEIGHT};
  vec3 transformed = vec3(root.x + blade.x * step(0.02, grown) + sway, terrainHeight(root) - 0.012 + blade.y * grown, root.y + blade.z * step(0.02, grown));
  vRise = position.y / ${BLADE_HEIGHT};
  vTint = aGrowth.z;
`;

const HEADER_GLSL = /* glsl */ `
  attribute vec2 aSpot;
  attribute vec3 aGrowth;
  uniform vec3 uEye;
  uniform vec4 uArea;
  uniform float uWind;
  uniform sampler2D uCoverMap;
  uniform sampler2D uTerrain;
  varying float vRise;
  varying float vTint;
  float terrainHeight(vec2 spot) {
    vec2 cell = spot - uArea.xy - 0.5;
    ivec2 low = ivec2(floor(cell));
    ivec2 last = ivec2(uArea.zw) - 1;
    vec2 part = fract(cell);
    float a = texelFetch(uTerrain, clamp(low, ivec2(0), last), 0).r;
    float b = texelFetch(uTerrain, clamp(low + ivec2(1, 0), ivec2(0), last), 0).r;
    float c = texelFetch(uTerrain, clamp(low + ivec2(0, 1), ivec2(0), last), 0).r;
    float d = texelFetch(uTerrain, clamp(low + ivec2(1, 1), ivec2(0), last), 0).r;
    return mix(mix(a, b, part.x), mix(c, d, part.x), part.y);
  }
`;

export type GrassGround = Readonly<{ area: Vector4; coverMap: Texture; heightsCentimeters: Int16Array }>;
export type GrassBlades = Readonly<{ mesh: Mesh; follow: (eye: Vector3, elapsedSeconds: number) => void }>;

export function createGrassBlades({ area, coverMap, heightsCentimeters }: GrassGround, random: Random): GrassBlades {
  const terrain = new DataTexture(Float32Array.from(heightsCentimeters, (height) => height / 100), area.z, area.w, RedFormat, FloatType);
  terrain.needsUpdate = true;
  const uniforms = { uEye: { value: new Vector3() }, uWind: { value: 0 }, uArea: { value: area }, uCoverMap: { value: coverMap }, uTerrain: { value: terrain } };
  const material = new MeshStandardMaterial({ roughness: 0.8, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uShade: { value: linear(LAWN_COLORS.shade) }, uBody: { value: linear(LAWN_COLORS.body) }, uSunlit: { value: linear(LAWN_COLORS.sunlit) }, uDry: { value: linear(LAWN_COLORS.dry) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${HEADER_GLSL}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
      .replace("#include <begin_vertex>", BLADE_GLSL);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRise;\nvarying float vTint;\nuniform vec3 uShade, uBody, uSunlit, uDry;")
      .replace("#include <map_fragment>", "vec3 tip = vTint > 0.93 ? uDry : mix(uBody, uSunlit, vTint);\ndiffuseColor.rgb = mix(uShade, tip, 0.25 + 0.75 * vRise);")
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;");
  };
  const mesh = new Mesh(createTufts(random), material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    follow: (eye, elapsedSeconds) => {
      uniforms.uEye.value.copy(eye);
      uniforms.uWind.value = elapsedSeconds;
    },
  };
}

function createTufts(random: Random): InstancedBufferGeometry {
  const count = Math.round((2 * REACH_METERS) ** 2 * TUFTS_PER_SQUARE_METER);
  const positions = Array.from({ length: BLADES_PER_TUFT }, () => {
    const [angle, spread, lean] = [random() * Math.PI * 2, randomBetween(random, 0.005, 0.05), randomBetween(random, 0.012, 0.045)];
    const [x, z] = [Math.cos(angle) * spread, Math.sin(angle) * spread];
    const [sideX, sideZ] = [-Math.sin(angle) * 0.0042, Math.cos(angle) * 0.0042];
    return [x - sideX, 0, z - sideZ, x + sideX, 0, z + sideZ, x + Math.cos(angle) * lean, BLADE_HEIGHT * randomBetween(random, 0.65, 1), z + Math.sin(angle) * lean];
  }).flat();
  const geometry = new InstancedBufferGeometry();
  geometry.instanceCount = count;
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(positions.map((_, index) => Number(index % 3 === 1)), 3));
  geometry.setAttribute("aSpot", new InstancedBufferAttribute(Float32Array.from({ length: count * 2 }, random), 2));
  geometry.setAttribute("aGrowth", new InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, (_, index) => (index % 3 === 0 ? randomBetween(random, 0.65, 1.25) : random())), 3));
  return geometry;
}

const linear = ([red, green, blue]: Rgb): Color => new Color().setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace);
