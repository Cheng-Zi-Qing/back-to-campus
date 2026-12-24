import { BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, LOD, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector4 } from "three";
import type { Texture } from "three";
import { createGrassBlades } from "../assets/grass/grassBlades";
import type { GrassBlades } from "../assets/grass/grassBlades";
import { createLawnTexture, LAWN_TILE_METERS } from "../assets/grass/lawnTexture";
import { LAWN_COLORS } from "../assets/materials/catalog";
import { loadSurface } from "../assets/materials/loadSurface";
import type { Surface } from "../assets/materials/loadSurface";
import type { Random } from "../random";
import type { HeightGrid } from "./heightGrid";
import { splitArea } from "./chunks";
import type { Area, MapPackage } from "./mapPackage";

const CHUNK_METERS = 220;
const DETAIL_LEVELS = [{ cell: 2, from: 0 }, { cell: 5, from: 380 }, { cell: 10, from: 900 }] as const;
const SKIRT_METERS = 2;
const SURROUNDINGS_CELL = 20;
const HORIZON_METERS = 1800;
const GROUND_GLSL = /* glsl */ `
  const vec3 SAND = vec3(0.58, 0.47, 0.31);
  const vec3 WET_SAND = vec3(0.5, 0.44, 0.4);
  const vec3 ROCK_BED = vec3(0.19, 0.172, 0.145);
  const vec3 POURED_CONCRETE = vec3(0.36, 0.325, 0.275);
  vec2 areaUv = (vSpot - uArea.xy) / uArea.zw;
  vec2 aerialUv = (vSpot - uAerial.xy) / uAerial.zw;
  vec3 aerial = texture2D(uAerialMap, vec2(aerialUv.x, 1.0 - aerialUv.y)).rgb;
  vec3 aerialSoft = texture2D(uAerialMap, vec2(aerialUv.x, 1.0 - aerialUv.y), 5.0).rgb;
  vec3 edges = (texture2D(uCoverMap, vec2(areaUv.x, 1.0 - areaUv.y)).rgb * 255.0 - 128.0) / 32.0;
  float ragged = (texture2D(uSidewalkMap, vSpot / 0.9).g + texture2D(uSidewalkMap, vSpot.yx / 0.31).g - 0.5) * 0.09;
  float soft = max(0.006, 0.6 * length(fwidth(vSpot)));
  vec3 cover = smoothstep(-soft, soft, edges + vec3(ragged, 0.0, ragged * 3.0));
  vec3 surfaces = texture2D(uRoadsMap, vec2(areaUv.x, 1.0 - areaUv.y)).rgb;
  float isConcreteRoad = smoothstep(0.48, 0.52, surfaces.r);
  vec2 shores = smoothstep(-soft, soft, (surfaces.gb * 255.0 - 128.0) / 32.0 + ragged * 3.0);
  float inside = step(0.0, areaUv.x) * step(areaUv.x, 1.0) * step(0.0, areaUv.y) * step(areaUv.y, 1.0);
  float hasPhoto = step(0.0, aerialUv.x) * step(aerialUv.x, 1.0) * step(0.0, aerialUv.y) * step(aerialUv.y, 1.0);
  float distanceAway = length(vViewPosition);
  vec3 blades = texture2D(uLawnMap, vSpot / uLawnTile).rgb;
  float drift = texture2D(uSidewalkMap, vSpot / 41.0).g + texture2D(uSidewalkMap, vSpot.yx / 13.0).g;
  float dryness = smoothstep(0.26, 0.42, drift);
  vec3 lawn = mix(blades, uLawnFar, smoothstep(5.0, 45.0, distanceAway) * 0.85);
  lawn *= mix(vec3(0.74, 0.9, 0.66), vec3(1.3, 1.1, 1.2), dryness);
  lawn *= mix(1.0, 0.45, smoothstep(-0.14, -0.01, edges.r) * (1.0 - smoothstep(12.0, 40.0, distanceAway)));
  float wobble = (drift - 0.35) * 3.0;
  float band = smoothstep(-0.8, 0.8, sin(vSpot.y * 3.14159 / 1.5 + wobble));
  float crossBand = smoothstep(-0.8, 0.8, sin(vSpot.x * 3.14159 / 2.6 + wobble));
  float streaks = texture2D(uSidewalkMap, vSpot * vec2(0.021, 0.19)).g + texture2D(uSidewalkMap, vSpot * vec2(0.13, 0.017)).g;
  lawn *= mix(vec3(1.0), vec3(1.5, 1.24, 1.7), smoothstep(0.24, 0.36, streaks) * 0.8);
  vec2 gaze = normalize(vSpot - cameraPosition.xz + 0.001);
  lawn *= 1.0 + ((band - 0.5) * 0.42 + (crossBand - 0.5) * 0.3) * gaze.x * (0.6 + 0.5 * dryness);
  vec2 slab = abs(fract(vSpot / 1.8) - 0.5) * 1.8;
  float seam = smoothstep(0.006, 0.02, 0.9 - max(slab.x, slab.y));
  seam = mix(seam, 1.0, smoothstep(12.0, 45.0, distanceAway));
  vec3 slabTone = vec3(0.93 + 0.14 * fract(sin(dot(floor(vSpot / 1.8 + 0.5), vec2(12.99, 78.23))) * 43758.5));
  vec3 concrete = texture2D(uSidewalkMap, vSpot / uSidewalkTile).rgb * uSidewalkGain * slabTone * mix(0.5, 1.0, seam);
  vec3 asphalt = texture2D(uAsphaltMap, vSpot / uAsphaltTile).rgb * uAsphaltGain * mix(0.8, 1.15, smoothstep(0.2, 0.45, drift));
  float aggregate = dot(texture2D(uAsphaltMap, vSpot / uAsphaltTile).rgb, vec3(0.333)) / max(0.02, dot(texture2D(uAsphaltMap, vSpot / uAsphaltTile, 12.0).rgb, vec3(0.333)));
  vec3 poured = POURED_CONCRETE * mix(1.0, aggregate, 0.55) * mix(0.84, 1.08, smoothstep(0.2, 0.45, drift));
  float gutter = 1.0 - 0.22 * (1.0 - smoothstep(0.05, 0.5, edges.g));
  asphalt = mix(asphalt, poured, isConcreteRoad) * gutter;
  vec3 ballast = vec3(0.3, 0.26, 0.23) * (0.5 + blades.g * 2.0);
  vec3 near = mix(mix(mix(lawn, concrete, cover.r), asphalt, cover.g), ballast, cover.b);
  float grains = texture2D(uAsphaltMap, vSpot / 0.7).g / max(0.02, texture2D(uAsphaltMap, vSpot / 0.7, 12.0).g);
  float dunes = texture2D(uSidewalkMap, vSpot / 7.3).g + texture2D(uSidewalkMap, vSpot.yx / 3.1).g;
  float wet = 1.0 - smoothstep(0.12, 0.55, vHeight - uWaterLevel + (drift - 0.35) * 0.5);
  vec3 sand = SAND * mix(1.0, grains, 0.35 * (1.0 - smoothstep(6.0, 40.0, distanceAway))) * mix(0.86, 1.1, smoothstep(0.24, 0.42, dunes)) * mix(vec3(1.0), WET_SAND, wet);
  near = mix(mix(near, sand, shores.x), ROCK_BED * grains, shores.y);
  float photo = smoothstep(120.0, 700.0, distanceAway) * inside * hasPhoto * 0.7;
  vec3 tinted = mix(near, near * clamp(aerialSoft / vec3(0.19, 0.2, 0.13), 0.8, 1.25), 0.25 * hasPhoto * (1.0 - cover.r) * (1.0 - cover.g));
  diffuseColor.rgb = mix(mix(uLawnFar * 0.8, tinted, inside), aerial, photo);
`;

const RELIEF_GLSL = /* glsl */ `
  #include <normal_fragment_begin>
  float fades = 1.0 - smoothstep(15.0, 60.0, length(vViewPosition));
  vec2 bumps = mix((texture2D(uSidewalkNormal, vSpot / uSidewalkTile).xy * 2.0 - 1.0) * cover.r * (1.0 - max(shores.x, shores.y)), (texture2D(uAsphaltNormal, vSpot / uAsphaltTile).xy * 2.0 - 1.0) * 1.3, cover.g) * fades;
  normal = normalize(normal + (viewMatrix * vec4(bumps.x, 0.0, -bumps.y, 0.0)).xyz);
`;
const FRAGMENT_HEADER = /* glsl */ `
  #include <common>
  varying vec2 vSpot;
  varying float vHeight;
  uniform float uWaterLevel;
  uniform sampler2D uAerialMap, uCoverMap, uRoadsMap, uLawnMap, uSidewalkMap, uAsphaltMap, uSidewalkNormal, uAsphaltNormal;
  uniform vec4 uArea, uAerial;
  uniform vec3 uSidewalkGain, uAsphaltGain, uLawnFar;
  uniform float uSidewalkTile, uAsphaltTile, uLawnTile;
`;

export type Ground = Readonly<{ group: Group; blades: GrassBlades; material: MeshStandardMaterial; concrete: Surface; surfaces: Texture }>;

export async function createGround(map: MapPackage, terrain: HeightGrid, random: Random): Promise<Ground> {
  const loader = new TextureLoader();
  const [aerialMap, coverMap, roadsMap, sidewalk, asphalt] = await Promise.all([loader.loadAsync(map.aerialUrl), loader.loadAsync(map.groundUrl), loader.loadAsync(map.roadsUrl), loadSurface("sidewalk"), loadSurface("asphalt")]);
  aerialMap.colorSpace = SRGBColorSpace;
  for (const texture of [aerialMap, coverMap, roadsMap]) texture.anisotropy = 16;
  const area = asRectangle(map.summary.areaMeters);
  const [red, green, blue] = LAWN_COLORS.body;
  const material = new MeshStandardMaterial({ roughness: 0.93, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uAerialMap: { value: aerialMap },
      uCoverMap: { value: coverMap },
      uRoadsMap: { value: roadsMap },
      uLawnMap: { value: createLawnTexture(random) },
      uLawnTile: { value: LAWN_TILE_METERS },
      uLawnFar: { value: new Color().setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace) },
      uSidewalkMap: { value: sidewalk.color },
      uSidewalkNormal: { value: sidewalk.normal },
      uSidewalkGain: { value: sidewalk.gain },
      uSidewalkTile: { value: sidewalk.tileMeters },
      uAsphaltMap: { value: asphalt.color },
      uAsphaltNormal: { value: asphalt.normal },
      uAsphaltGain: { value: asphalt.gain },
      uAsphaltTile: { value: asphalt.tileMeters },
      uWaterLevel: { value: map.summary.waterLevel },
      uArea: { value: area },
      uAerial: { value: asRectangle(map.summary.aerialMeters) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSpot;\nvarying float vHeight;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 grounded = modelMatrix * vec4(position, 1.0);\nvSpot = grounded.xz;\nvHeight = grounded.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", FRAGMENT_HEADER)
      .replace("#include <map_fragment>", GROUND_GLSL)
      .replace("#include <normal_fragment_begin>", RELIEF_GLSL);
  };
  const blades = createGrassBlades({ area, coverMap, heightsCentimeters: map.terrain }, random);
  return { group: createTerrain(terrain, material).add(createSurroundings(terrain, material)), blades, material, concrete: sidewalk, surfaces: roadsMap };
}

const asRectangle = ({ west, east, north, south }: Area): Vector4 => new Vector4(west, north, east - west, south - north);

function createTerrain(terrain: HeightGrid, material: MeshStandardMaterial): Group {
  const group = new Group();
  for (const piece of splitArea(terrain.area, CHUNK_METERS)) {
    const [x, z] = [(piece.west + piece.east) / 2, (piece.north + piece.south) / 2];
    const levels = new LOD();
    levels.position.set(x, 0, z);
    for (const { cell, from } of DETAIL_LEVELS) {
      const mesh = new Mesh(createPatch(piece, terrain, cell).translate(-x, 0, -z), material);
      mesh.receiveShadow = true;
      levels.addLevel(mesh, from);
    }
    group.add(levels);
  }
  return group;
}

function createPatch(piece: Area, { heightAt }: HeightGrid, cell: number): BufferGeometry {
  const xs = withSkirt(piece.west, piece.east, cell);
  const zs = withSkirt(piece.north, piece.south, cell);
  const positions = new Float32Array(xs.length * zs.length * 3);
  const normals = new Float32Array(positions.length);
  zs.forEach(({ at: z, drop: dropZ }, row) =>
    xs.forEach(({ at: x, drop: dropX }, column) => {
      const slopeX = (heightAt(x + cell / 2, z) - heightAt(x - cell / 2, z)) / cell;
      const slopeZ = (heightAt(x, z + cell / 2) - heightAt(x, z - cell / 2)) / cell;
      const length = Math.hypot(slopeX, 1, slopeZ);
      const offset = (row * xs.length + column) * 3;
      positions.set([x, heightAt(x, z) - Math.max(dropX, dropZ), z], offset);
      normals.set([-slopeX / length, 1 / length, -slopeZ / length], offset);
    }),
  );
  const indices = new Uint32Array((xs.length - 1) * (zs.length - 1) * 6);
  for (let row = 0; row < zs.length - 1; row++) {
    for (let column = 0; column < xs.length - 1; column++) {
      const corner = row * xs.length + column;
      const below = corner + xs.length;
      indices.set([corner, below, corner + 1, corner + 1, below, below + 1], (row * (xs.length - 1) + column) * 6);
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(positions, 3))
    .setAttribute("normal", new BufferAttribute(normals, 3))
    .setIndex(new BufferAttribute(indices, 1));
}

function withSkirt(start: number, end: number, cell: number): { at: number; drop: number }[] {
  const inner = Array.from({ length: Math.round((end - start) / cell) + 1 }, (_, index) => ({ at: Math.min(end, start + index * cell), drop: 0 }));
  return [{ at: start, drop: SKIRT_METERS }, ...inner, { at: end, drop: SKIRT_METERS }];
}

function createSurroundings({ area, heightAt }: HeightGrid, material: MeshStandardMaterial): Mesh {
  const edge = (from: number, to: number): number[] => Array.from({ length: Math.round((to - from) / SURROUNDINGS_CELL) + 1 }, (_, index) => from + index * SURROUNDINGS_CELL);
  const north = edge(area.west, area.east).map((x) => [x, area.north] as const);
  const south = edge(area.west, area.east).map((x) => [x, area.south] as const).reverse();
  const east = edge(area.north, area.south).map((z) => [area.east, z] as const);
  const west = edge(area.north, area.south).map((z) => [area.west, z] as const).reverse();
  const rim = [...north, ...east, ...south, ...west];
  const [centerX, centerZ] = [(area.west + area.east) / 2, (area.north + area.south) / 2];
  const positions = rim.slice(1).flatMap(([x, z], index) => {
    const [fromX, fromZ] = rim[index] ?? [x, z];
    const far = (px: number, pz: number): number[] => {
      const reach = 1 + HORIZON_METERS / Math.hypot(px - centerX, pz - centerZ);
      return [centerX + (px - centerX) * reach, heightAt(px, pz), centerZ + (pz - centerZ) * reach];
    };
    const [a, b] = [[fromX, heightAt(fromX, fromZ), fromZ], [x, heightAt(x, z), z]];
    return [...a, ...b, ...far(x, z), ...a, ...far(x, z), ...far(fromX, fromZ)];
  });
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}
