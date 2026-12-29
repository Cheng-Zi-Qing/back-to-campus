import { alongWind, WIND_TOWARD } from "../../atmosphere/prevailingWind";
import type { WindMove } from "../../atmosphere/prevailingWind";
import { DataTexture, DoubleSide, FloatType, Frustum, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, RedFormat, Vector3, Vector4 } from "three";
import type { Camera, IUniform, Texture } from "three";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import { LAWN_COLORS, linearColor } from "../materials/catalog";
import { isTileInSight, tileOf } from "./grassTiles";
import type { Lawn, LawnView } from "./grassTiles";
import { skyThroughBlades } from "../../world/thinBlades";
import { LAWN_TONE_GLSL, NOISE_GLSL } from "../../world/groundRelief";

type Layer = Lawn & Readonly<{ tuftsPerSquareMeter: number; bladeWidth: number }>;

export const GRASS_REACH_METERS = 26;
const LAYERS: readonly Layer[] = [
  { reach: 6, across: 4, tuftsPerSquareMeter: 900, bladeWidth: 0.0034 },
  { reach: GRASS_REACH_METERS, across: 8, tuftsPerSquareMeter: 78, bladeWidth: 0.006 },
];
const BLADES_PER_TUFT = 5;
const BLADE_HEIGHT = 0.058;
const STEEPEST_LAWN = 0.6;
const BLADE_SPLAY = 0.55;
const BLADE_ROOT_LIGHT = "0.85";

const LEAN_TOWARD = WIND_TOWARD;
const WAVES_TOWARD = { wide: WIND_TOWARD, fine: WIND_TOWARD + 0.25 } as const;
export const GRASS_MOVES: readonly WindMove[] = [{ what: "grass leaning", toward: LEAN_TOWARD }, { what: "wide gusts over the grass", toward: WAVES_TOWARD.wide }, { what: "fine gusts over the grass", toward: WAVES_TOWARD.fine }];

export const GRASS_DISTANCE_GLSL = /* glsl */ `
  float grassDistance(float across, float eyeAbove) {
    return length(vec2(across, max(0.0, eyeAbove - 2.2) * 2.6));
  }
`;

const BLADE_GLSL = /* glsl */ `
  vec2 span = vec2(uReach * 2.0);
  vec2 away = mod(aSpot * span - uEye.xz, span) - span * 0.5;
  vec2 root = uEye.xz + away;
  vec2 areaUv = (root - uArea.xy) / uArea.zw;
  vec3 cover = textureLod(uCoverMap, vec2(areaUv.x, 1.0 - areaUv.y), 0.0).rgb;
  float isLawn = step(max(cover.r, max(cover.g, cover.b)), 0.498) * step(0.0, areaUv.x) * step(areaUv.x, 1.0) * step(0.0, areaUv.y) * step(areaUv.y, 1.0);
  vec3 ground = terrainAt(root);
  float distanceAway = grassDistance(length(away), uEye.y - ground.x);
  float clump = 0.62 + 0.75 * spotNoise(root * 4.1);
  float grown = isLawn * step(textureLod(uIndoors, areaUv, 0.0).r, 0.7) * smoothstep(uReach, uReach * 0.55, distanceAway) * aGrowth.x * clump;
  float spread = 1.0 + distanceAway / 7.0;
  grown *= step(length(ground.yz), ${STEEPEST_LAWN});
  float turn = aGrowth.y * 6.2831853;
  vec3 blade = vec3(position.x * cos(turn) - position.z * sin(turn), position.y, position.x * sin(turn) + position.z * cos(turn)) * vec3(spread, 1.0, spread);
  #ifdef DRAWN
    float toEdge = (0.502 - max(cover.r, max(cover.g, cover.b))) * 255.0 / 32.0;
    blade *= vec3(2.8, 3.6 * (0.7 + 0.3 * smoothstep(0.0, 5.0, distanceAway)) * mix(0.28, 1.0, smoothstep(0.1, 1.1, toEdge)), 2.8);
  #endif
  float sway = sin(uWind * 1.7 + root.x * 0.9 + root.y * 0.6) * (0.004 + 0.02 * uBreeze) * blade.y / ${BLADE_HEIGHT};
  vec3 transformed = vec3(root.x + blade.x * step(0.02, grown) + sway, ground.x - 0.012 + blade.y * grown, root.y + blade.z * step(0.02, grown));
  float wave = smoothstep(0.52, 0.74, spotNoise(root * 0.16 + uWind * -${alongWind(WAVES_TOWARD.wide, 0.65192)}) * 0.75 + spotNoise(root * 0.6 + uWind * -${alongWind(WAVES_TOWARD.fine, 1.13137)}) * 0.25) * smoothstep(0.0, 0.7, uBreeze);
  #ifdef DRAWN
    transformed.xz += mat2(cos(uVeer), sin(uVeer), -sin(uVeer), cos(uVeer)) * ${alongWind(LEAN_TOWARD, 0.10548)} * (0.12 + 0.35 * uBreeze + wave) * blade.y / 0.2 * grown;
    vGust = wave;
    vWash = spotNoise(root / 6.0) * 0.55 + spotNoise(root / 1.7 + 9.0) * 0.3 + spotNoise(root * 1.9) * 0.15;
  #endif
  vec2 fromWings = root - uWash.xy;
  float farFromWings = length(fromWings) + 0.001;
  float pressed = uWash.z * exp(-pow(farFromWings / (uWash.w * 1.7), 2.0)) * (0.8 + 0.2 * sin(uWind * 31.0 - farFromWings * 7.0 + aGrowth.y * 6.28));
  transformed.xz += fromWings / farFromWings * min(1.1, pressed) * blade.y * grown;
  transformed.y -= min(0.8, pressed * 0.75) * blade.y * grown;
  vRise = position.y / ${BLADE_HEIGHT};
  vTint = mix(aGrowth.z, 0.35, smoothstep(5.0, 20.0, distanceAway));
  vTone = lawnTone(root) * mowing(root, vec3(root.x, ground.x, root.y) - uEye) * (0.72 + 0.4 * clump);
  vTone *= 1.0 + 0.75 * min(1.0, pressed) * (0.6 + 0.4 * sin(farFromWings * 5.0 - uWind * 16.0));
  #ifndef DRAWN
    vec2 aerialUv = (root - uAerial.xy) / uAerial.zw;
    float hasPhoto = step(0.0, aerialUv.x) * step(aerialUv.x, 1.0) * step(0.0, aerialUv.y) * step(aerialUv.y, 1.0);
    vTone *= mix(vec3(1.0), lawnTint(textureLod(uAerialMap, vec2(aerialUv.x, 1.0 - aerialUv.y), 4.0).rgb), hasPhoto);
  #endif
`;

const HEADER_GLSL = /* glsl */ `
  attribute vec2 aSpot;
  attribute vec3 aGrowth;
  uniform vec3 uEye;
  uniform vec4 uArea, uAerial;
  uniform sampler2D uAerialMap;
  uniform float uWind;
  uniform float uBreeze;
  uniform float uVeer;
  uniform float uReach;
  uniform vec4 uWash;
  uniform sampler2D uCoverMap;
  uniform sampler2D uIndoors;
  uniform sampler2D uTerrain;
  varying float vRise;
  varying float vTint;
  varying vec3 vTone;
  varying float vGust;
  varying float vWash;
  ${NOISE_GLSL}
  ${LAWN_TONE_GLSL}
  ${GRASS_DISTANCE_GLSL}
  vec3 terrainAt(vec2 spot) {
    vec2 cell = spot - uArea.xy - 0.5;
    ivec2 low = ivec2(floor(cell));
    ivec2 last = ivec2(uArea.zw) - 1;
    vec2 part = fract(cell);
    float a = texelFetch(uTerrain, clamp(low, ivec2(0), last), 0).r;
    float b = texelFetch(uTerrain, clamp(low + ivec2(1, 0), ivec2(0), last), 0).r;
    float c = texelFetch(uTerrain, clamp(low + ivec2(0, 1), ivec2(0), last), 0).r;
    float d = texelFetch(uTerrain, clamp(low + ivec2(1, 1), ivec2(0), last), 0).r;
    return vec3(mix(mix(a, b, part.x), mix(c, d, part.x), part.y), mix(b - a, d - c, part.y), mix(c - a, d - b, part.x));
  }
`;

export type GrassGround = Readonly<{ area: Vector4; coverMap: Texture; indoors: Texture; heightsCentimeters: Int16Array; aerial: Texture; aerialArea: Vector4 }>;
export type GrassBlades = Readonly<{ mesh: Group; wash: Vector4; showWhole: () => void; follow: (camera: Camera, wind: Readonly<{ seconds: number; breeze: number; veer: number }>) => void }>;

export function createGrassBlades({ area, coverMap, indoors, heightsCentimeters, aerial, aerialArea }: GrassGround, random: Random): GrassBlades {
  const terrain = new DataTexture(new Float32Array(heightsCentimeters).map((height) => height / 100), area.z, area.w, RedFormat, FloatType);
  terrain.needsUpdate = true;
  const uniforms = { uEye: { value: new Vector3() }, uWash: { value: new Vector4(0, 0, 0, 1) }, uWind: { value: 0 }, uBreeze: { value: 0 }, uVeer: { value: 0 }, uArea: { value: area }, uCoverMap: { value: coverMap }, uIndoors: { value: indoors }, uTerrain: { value: terrain }, uAerialMap: { value: aerial }, uAerial: { value: aerialArea } };
  const tiles = LAYERS.flatMap((layer) => createLayer(layer, uniforms, random));
  const mesh = new Group().add(...tiles.map(({ mesh: blades }) => blades));
  return {
    mesh,
    wash: uniforms.uWash.value,
    showWhole: () => {
      for (const tile of tiles) tile.mesh.visible = true;
    },
    follow: (camera, { seconds, breeze, veer }) => {
      const view = viewOf(camera);
      for (const tile of tiles) tile.mesh.visible = isTileInSight(tile.tile, tile.layer, view);
      uniforms.uEye.value.copy(view.eye);
      uniforms.uWind.value = seconds;
      uniforms.uBreeze.value = breeze;
      uniforms.uVeer.value = veer;
    },
  };
}

function viewOf(camera: Camera): LawnView {
  camera.updateMatrixWorld();
  return { eye: new Vector3().setFromMatrixPosition(camera.matrixWorld), frustum: new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)) };
}

type GrassTile = Readonly<{ mesh: Mesh; tile: number; layer: Layer }>;

function createLayer(layer: Layer, shared: Readonly<Record<string, IUniform>>, random: Random): readonly GrassTile[] {
  const material = new MeshStandardMaterial({ roughness: 0.8, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { uReach: { value: layer.reach }, uShade: { value: linearColor(LAWN_COLORS.shade) }, uBody: { value: linearColor(LAWN_COLORS.body) }, uSunlit: { value: linearColor(LAWN_COLORS.sunlit) }, uDry: { value: linearColor(LAWN_COLORS.dry) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${HEADER_GLSL}`)
      .replace("#include <beginnormal_vertex>", "float faces = aGrowth.y * 6.2831853;\nvec3 objectNormal = normalize(vec3(normal.x * cos(faces) - normal.z * sin(faces), 1.0, normal.x * sin(faces) + normal.z * cos(faces)));")
      .replace("#include <begin_vertex>", BLADE_GLSL);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRise;\nvarying float vTint;\nvarying vec3 vTone;\nvarying float vGust;\nvarying float vWash;\nuniform vec3 uShade, uBody, uSunlit, uDry;")
      .replace("#include <map_fragment>", `vec3 tip = vTint > ${(1 - LAWN_COLORS.dryShare).toFixed(2)} ? uDry : mix(uBody, uSunlit, vTint * 0.8);\ndiffuseColor.rgb = mix(uShade * ${BLADE_ROOT_LIGHT}, tip * 1.1, smoothstep(0.0, 0.7, vRise)) * vTone;\n` + "#ifdef DRAWN\ndiffuseColor.rgb = mix(mix(vec3(0.17, 0.34, 0.1), vec3(0.3, 0.46, 0.12), smoothstep(0.4, 0.62, vWash)), mix(vec3(0.4, 0.58, 0.16), vec3(0.72, 0.82, 0.36), vGust), vRise * vRise * 0.85);\n#endif")
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_end>", skyThroughBlades("1.0"));
  };
  return createTufts(layer, random).map((tufts, tile) => {
    const mesh = new Mesh(tufts, material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return { mesh, tile, layer };
  });
}

function createTufts({ reach, across, tuftsPerSquareMeter, bladeWidth }: Layer, random: Random): readonly InstancedBufferGeometry[] {
  const count = Math.round((2 * reach) ** 2 * tuftsPerSquareMeter);
  const blades = Array.from({ length: BLADES_PER_TUFT }, () => {
    const [angle, spread, lean] = [random() * Math.PI * 2, randomBetween(random, 0.005, 0.05), randomBetween(random, 0.012, 0.045)];
    const [x, z] = [Math.cos(angle) * spread, Math.sin(angle) * spread];
    const [sideX, sideZ] = [-Math.sin(angle) * bladeWidth, Math.cos(angle) * bladeWidth];
    const outward = [Math.cos(angle) * BLADE_SPLAY, 1, Math.sin(angle) * BLADE_SPLAY];
    const corners = [x - sideX, 0, z - sideZ, x + sideX, 0, z + sideZ, x + Math.cos(angle) * lean, BLADE_HEIGHT * randomBetween(random, 0.65, 1), z + Math.sin(angle) * lean];
    return { corners, normals: [...outward, ...outward, ...outward] };
  });
  const position = new Float32BufferAttribute(blades.flatMap(({ corners }) => corners), 3);
  const normal = new Float32BufferAttribute(blades.flatMap(({ normals }) => normals), 3);
  const spots = Float32Array.from({ length: count * 2 }, random);
  const growths = Float32Array.from({ length: count * 3 }, (_, index) => (index % 3 === 0 ? randomBetween(random, 0.65, 1.25) : random()));
  const tuftsByTile = Array.from({ length: across ** 2 }, (): number[] => []);
  for (let tuft = 0; tuft < count; tuft++) tuftsByTile[tileOf([spots[tuft * 2] ?? 0, spots[tuft * 2 + 1] ?? 0], across)]?.push(tuft);
  return tuftsByTile.map((tufts) => {
    const geometry = new InstancedBufferGeometry();
    geometry.instanceCount = tufts.length;
    geometry.setAttribute("position", position);
    geometry.setAttribute("normal", normal);
    geometry.setAttribute("aSpot", new InstancedBufferAttribute(pickedFrom(spots, tufts, 2), 2));
    geometry.setAttribute("aGrowth", new InstancedBufferAttribute(pickedFrom(growths, tufts, 3), 3));
    return geometry;
  });
}

function pickedFrom(values: Float32Array, tufts: readonly number[], size: number): Float32Array {
  const picked = new Float32Array(tufts.length * size);
  tufts.forEach((tuft, index) => picked.set(values.subarray(tuft * size, (tuft + 1) * size), index * size));
  return picked;
}
