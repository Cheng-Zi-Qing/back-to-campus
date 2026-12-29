import { skyThroughBlades } from "./thinBlades";
import { BufferAttribute, BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter, LOD, Mesh, MeshStandardMaterial, RedFormat, Vector4 } from "three";
import type { Texture } from "three";
import { GROUND_NAME } from "../architecture/groundCover";
import type { IndoorCells } from "./buildings/volumes";
import { createGrassBlades, GRASS_DISTANCE_GLSL, GRASS_REACH_METERS } from "../assets/grass/grassBlades";
import type { GrassBlades } from "../assets/grass/grassBlades";
import { createLawnTexture, LAWN_TILE_METERS } from "../assets/grass/lawnTexture";
import { LAWN_COLORS, linearColor } from "../assets/materials/catalog";
import { pictureSoon } from "../assets/loadPicture";
import { loadSurface } from "../assets/materials/loadSurface";
import type { Surface } from "../assets/materials/loadSurface";
import type { Random } from "../random";
import type { HeightGrid } from "./heightGrid";
import { createTerrain } from "./terrainMesh";
import { DRAWN_LAWN_GLSL, DRAWN_PAVING_GLSL, FALLEN_LEAVES_GLSL } from "../look/drawnGround";
import { splitArea } from "./chunks";
import { LAWN_TONE_GLSL, NOISE_GLSL, PAVING_RELIEF_GLSL } from "./groundRelief";
import { BRICK_PATTERN_GLSL, planBrickPatterns } from "./brickPatterns";
import type { Area, MapPackage } from "./mapPackage";
import { brickRoads, layOfPaving } from "./workAhead";

const SURROUNDINGS_CELL = 20;
const HORIZON_METERS = 1800;
const GROUND_GLSL = /* glsl */ `
  const vec3 SAND = vec3(0.58, 0.47, 0.31);
  const vec3 WET_SAND = vec3(0.5, 0.44, 0.4);
  const vec3 ROCK_BED = vec3(0.19, 0.172, 0.145);
  const vec3 POURED_CONCRETE = vec3(0.39, 0.369, 0.334);
  const vec3 YARD_CONCRETE = vec3(0.335, 0.312, 0.274);
  const float YARD_TAR = 1.08;
  const float SUN_BLEACHED_TAR = 1.9;
  const float THATCH_UNDER_BLADES = 0.86;
  vec2 areaUv = (vSpot - uArea.xy) / uArea.zw;
  readLaying(uLayMap, areaUv);
  vec2 aerialUv = (vSpot - uAerial.xy) / uAerial.zw;
  vec3 aerial = texture2D(uAerialMap, vec2(aerialUv.x, 1.0 - aerialUv.y)).rgb;
  vec3 aerialSoft = texture2D(uAerialMap, vec2(aerialUv.x, 1.0 - aerialUv.y), 4.0).rgb;
  vec3 edges = (texture2D(uCoverMap, vec2(areaUv.x, 1.0 - areaUv.y)).rgb * 255.0 - 128.0) / 32.0;
  float ragged = (texture2D(uSidewalkMap, vSpot / 0.9).g + texture2D(uSidewalkMap, vSpot.yx / 0.31).g - 0.5) * 0.09;
  float soft = max(0.006, 0.6 * length(fwidth(vSpot)));
  vec3 cover = smoothstep(-soft, soft, edges + vec3(ragged, 0.0, ragged * 3.0));
  vec3 surfaces = texture2D(uRoadsMap, vec2(areaUv.x, 1.0 - areaUv.y)).rgb;
  float isPaleYard = smoothstep(0.7, 0.78, surfaces.r) * (1.0 - cover.g);
  float isTarYard = smoothstep(0.23, 0.17, surfaces.r) * (1.0 - cover.g);
  float isYard = max(isPaleYard, isTarYard);
  float isConcreteRoad = smoothstep(0.48, 0.52, surfaces.r);
  float brickInside = (texture2D(uBrickMap, areaUv).r * 255.0 - 128.0) / 32.0;
  vec4 pattern = patternAt(uPatternMap, uPatternArea, vSpot);
  float isSlabPattern = texture2D(uPatternSlabs, (vSpot - uPatternArea.xy) / uPatternArea.zw).r * pattern.a;
  float isBrickRoad = max(smoothstep(-soft, soft, brickInside), pattern.a - isSlabPattern);
  vec2 shores = smoothstep(-soft, soft, (surfaces.gb * 255.0 - 128.0) / 32.0 + ragged * 3.0);
  float inside = step(0.0, areaUv.x) * step(areaUv.x, 1.0) * step(0.0, areaUv.y) * step(areaUv.y, 1.0);
  float hasPhoto = step(0.0, aerialUv.x) * step(aerialUv.x, 1.0) * step(0.0, aerialUv.y) * step(aerialUv.y, 1.0);
  float distanceAway = length(vViewPosition);
  float pixel = length(fwidth(vSpot));
  float drift = texture2D(uSidewalkMap, vSpot / 41.0).g + texture2D(uSidewalkMap, vSpot.yx / 13.0).g;
  float isCovered = 1.0 - smoothstep(GRASS_REACH * 0.16, GRASS_REACH * 0.5, grassDistance(length(vSpot - cameraPosition.xz), cameraPosition.y - vHeight));
  float isNearby = 1.0 - smoothstep(14.0, 45.0, distanceAway);
  vec3 fibres = texture2D(uLawnMap, vSpot / uLawnTile).rgb;
  vec3 pour = texture2D(uSidewalkMap, vSpot / uSidewalkTile).rgb;
  vec3 pourMean = texture2D(uSidewalkMap, vSpot / uSidewalkTile, 12.0).rgb;
  vec3 tar = texture2D(uAsphaltMap, vSpot / uAsphaltTile).rgb;
  vec3 tarMean = texture2D(uAsphaltMap, vSpot / uAsphaltTile, 12.0).rgb;
  float dryLand = inside * (1.0 - shores.x) * (1.0 - shores.y) * (1.0 - cover.b);
  float roadHere = dryLand * cover.g;
  float walkHere = dryLand * cover.r * (1.0 - cover.g);
  float lawnHere = dryLand * (1.0 - cover.r) * (1.0 - cover.g);
  vec3 lawn = vec3(0.0);
  vec3 concrete = vec3(0.0);
  vec3 asphalt = vec3(0.0);
  vec3 patterned = vec3(0.0);
  vec3 yardPour = vec3(0.0);
  vec3 yardTar = vec3(0.0);
  vec3 ballast = vec3(0.0);
  #ifndef DRAWN
    if (lawnHere > 0.0) {
      float hollows = lawnHeight(vSpot, pixel) / 0.1;
      vec3 thatch = fibres * (THATCH_UNDER_BLADES + hollows * 0.5) * mix(vec3(1.0), vec3(1.08, 1.0, 0.93), spotNoise(vSpot * 7.0));
      vec3 turf = mix(uLawnFar, fibres, isNearby * 0.6) * (0.9 + hollows * 0.75 + octave(vSpot, 38.0, pixel) * 0.7);
      lawn = mix(turf, thatch, isCovered) * lawnTone(vSpot) * mowing(vSpot, vec3(vSpot.x, vHeight, vSpot.y) - cameraPosition);
    }
    float hasSlabs = max(walkHere * (1.0 - isTarYard), isSlabPattern);
    if (hasSlabs > 0.0) {
      float sandGrain = octave(vSpot, 95.0, pixel) * 0.3 + octave(vSpot, 210.0, pixel) * 0.4 + octave(vSpot * vec2(1.0, 0.05), 130.0, pixel) * 0.16;
      float stain = spotNoise(vSpot / 1.1) * 0.5 + spotNoise(vSpot / 0.37 + 8.0) * 0.5;
      float joint = slabEdge(vSpot);
      float seam = mix(1.0, smoothstep(0.003, 0.02, joint), isNearby);
      float slabTone = 0.9 + 0.2 * spotHash(slabOf(vSpot));
      concrete = mix(pourMean, pour, 0.45) * uSidewalkGain * slabTone * (1.0 + sandGrain) * mix(0.86, 1.06, stain) * mix(0.34, 1.0, seam);
      concrete *= mix(0.86, 1.0, mix(1.0, smoothstep(0.0, 0.09, joint), isNearby));
      float litter = edges.r + (spotNoise(vSpot * 9.0) - 0.5) * 0.12;
      concrete *= mix(vec3(1.0), mix(vec3(0.42, 0.37, 0.28), vec3(1.0), smoothstep(-0.02, 0.13, litter)), isNearby * (1.0 - cover.g));
      yardPour = YARD_CONCRETE * mix(vec3(1.0), pour / max(pourMean, vec3(0.02)), 0.5) * (1.0 + sandGrain) * mix(0.8, 1.06, stain) * mix(0.86, 1.08, smoothstep(0.2, 0.45, drift));
    }
    if (pattern.a > 0.0) patterned = mix(patternedBricks(pattern.rgb, vSpot, pixel), pattern.rgb * concrete / max(pourMean * uSidewalkGain, vec3(0.02)), isSlabPattern);
    if (max(roadHere, walkHere * isTarYard) > 0.0) {
      float chips = spotNoise(vSpot * 105.0);
      float chipShare = 1.0 - smoothstep(0.3, 0.9, pixel * 105.0);
      float gravel = (smoothstep(0.62, 0.9, chips) * 0.6 - smoothstep(0.45, 0.1, chips) * 0.32) * chipShare + octave(vSpot, 150.0, pixel) * 0.5;
      yardTar = mix(tarMean, tar, 0.7) * uAsphaltGain * YARD_TAR * SUN_BLEACHED_TAR * mix(0.84, 1.1, smoothstep(0.2, 0.45, drift)) * (1.0 + gravel);
      float mended = repairPatch(vSpot);
      float mend = 1.0 - smoothstep(-0.02, 0.02, mended);
      float mendRim = (1.0 - smoothstep(0.015, 0.045, abs(mended))) * isNearby;
      asphalt = mix(tarMean, tar, 0.7) * uAsphaltGain * SUN_BLEACHED_TAR * mix(0.9, 1.1, smoothstep(0.2, 0.45, drift)) * (1.0 + gravel) * mix(1.0, 0.76, mend) * mix(1.0, 0.5, mendRim);
      vec3 poured = POURED_CONCRETE * mix(vec3(1.0), tar / max(tarMean, vec3(0.02)), 0.4) * mix(0.84, 1.08, smoothstep(0.2, 0.45, drift)) * (1.0 + gravel * 0.35);
      float gutter = 1.0 - 0.34 * (1.0 - smoothstep(0.02, 0.55, edges.g + (drift - 0.35) * 0.3));
      asphalt = mix(asphalt, poured, isConcreteRoad);
      if (isBrickRoad > 0.0) asphalt = mix(asphalt, brickRoad(vSpot, pixel), isBrickRoad);
      asphalt = mix(asphalt * gutter, patterned * gutter, pattern.a);
      asphalt *= mix(vec3(1.0), mix(vec3(0.66, 0.62, 0.55), vec3(1.0), smoothstep(-0.02, 0.12, edges.g + (spotNoise(vSpot * 9.0) - 0.5) * 0.2)), isNearby);
    }
  #else
    if (lawnHere > 0.0) {
      ${DRAWN_LAWN_GLSL}
    }
    if (max(roadHere, walkHere) > 0.0) {
      ${DRAWN_PAVING_GLSL}
    }
  #endif
  concrete = mix(mix(mix(concrete, yardPour, isPaleYard), yardTar, isTarYard), patterned, pattern.a);
  if (cover.b > 0.0) ballast = vec3(0.3, 0.26, 0.23) * (0.62 + spotNoise(vSpot * 22.0) * 0.5 + spotNoise(vSpot * 9.0) * 0.3);
  vec3 near = mix(mix(mix(lawn, concrete, cover.r), asphalt, cover.g), ballast, cover.b);
  float grains = texture2D(uAsphaltMap, vSpot / 0.7).g / max(0.02, texture2D(uAsphaltMap, vSpot / 0.7, 12.0).g);
  float dunes = texture2D(uSidewalkMap, vSpot / 7.3).g + texture2D(uSidewalkMap, vSpot.yx / 3.1).g;
  float wet = 1.0 - smoothstep(0.12, 0.55, vHeight - uWaterLevel + (drift - 0.35) * 0.5);
  vec3 sand = SAND * mix(1.0, grains, 0.35 * (1.0 - smoothstep(6.0, 40.0, distanceAway))) * mix(0.86, 1.1, smoothstep(0.24, 0.42, dunes)) * mix(vec3(1.0), WET_SAND, wet);
  near = mix(mix(near, sand, shores.x), ROCK_BED * grains, shores.y);
  ${FALLEN_LEAVES_GLSL}
  float photo = smoothstep(120.0, 700.0, distanceAway) * inside * hasPhoto * 0.7;
  vec3 tinted = mix(near, near * lawnTint(aerialSoft), hasPhoto * (1.0 - cover.r) * (1.0 - cover.g));
  #ifdef DRAWN
    tinted = near;
    photo *= 0.35;
  #endif
  diffuseColor.rgb = mix(mix(uLawnFar * 0.8, tinted, inside), aerial, photo);
`;

const RELIEF_GLSL = /* glsl */ `
  #include <normal_fragment_begin>
  float hasRelief = (1.0 - max(shores.x, shores.y)) * inside;
  float lawnShare = (1.0 - cover.r) * (1.0 - cover.g) * (1.0 - cover.b) * hasRelief;
  float slabShare = cover.r * (1.0 - cover.g) * hasRelief * (1.0 - isYard) * (1.0 - pattern.a + isSlabPattern);
  float tarShare = max(cover.g, cover.r * isTarYard * hasRelief);
  float reach = max(0.004, pixel);
  vec2 east = vec2(reach, 0.0);
  vec2 south = vec2(0.0, reach);
  vec2 lawnSlope = vec2(0.0);
  if (lawnShare > 0.0) lawnSlope = vec2(lawnHeight(vSpot + east, pixel) - lawnHeight(vSpot - east, pixel), lawnHeight(vSpot + south, pixel) - lawnHeight(vSpot - south, pixel)) / (2.0 * reach);
  vec2 slabSlope = vec2(0.0);
  if (slabShare > 0.0) slabSlope = vec2(slabHeight(vSpot + east, pixel) - slabHeight(vSpot - east, pixel), slabHeight(vSpot + south, pixel) - slabHeight(vSpot - south, pixel)) / (2.0 * reach);
  vec2 roadSlope = vec2(0.0);
  if (tarShare > 0.0) roadSlope = vec2(asphaltHeight(vSpot + east, pixel, isBrickRoad) - asphaltHeight(vSpot - east, pixel, isBrickRoad), asphaltHeight(vSpot + south, pixel, isBrickRoad) - asphaltHeight(vSpot - south, pixel, isBrickRoad)) / (2.0 * reach);
  float fades = 1.0 - smoothstep(15.0, 60.0, distanceAway);
  vec2 cracks = (texture2D(uAsphaltNormal, vSpot / uAsphaltTile).xy * 2.0 - 1.0) * 0.8 * fades * (1.0 - isBrickRoad);
  #ifdef DRAWN
    lawnSlope *= 0.35;
    slabSlope *= 0.0;
    roadSlope *= 0.0;
    cracks *= 0.0;
    fades = 0.0;
  #endif
  vec2 slope = lawnSlope * lawnShare + (slabSlope + slabTilt(vSpot) * fades) * slabShare + (roadSlope + vec2(-cracks.x, cracks.y)) * tarShare;
  normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);
`;
const FRAGMENT_HEADER = /* glsl */ `
  #include <common>
  varying vec2 vSpot;
  varying float vHeight;
  uniform float uWaterLevel;
  uniform vec4 uPatternArea;
  uniform sampler2D uPatternMap, uPatternSlabs, uBrickMap, uLayMap, uAerialMap, uCoverMap, uRoadsMap, uLawnMap, uSidewalkMap, uAsphaltMap, uAsphaltNormal;
  uniform vec4 uArea, uAerial;
  uniform vec3 uSidewalkGain, uAsphaltGain, uLawnFar;
  uniform float uSidewalkTile, uAsphaltTile, uLawnTile;
  ${GRASS_DISTANCE_GLSL}
  const float GRASS_REACH = ${GRASS_REACH_METERS.toFixed(1)};
  ${NOISE_GLSL}
  ${LAWN_TONE_GLSL}
  ${PAVING_RELIEF_GLSL}
  ${BRICK_PATTERN_GLSL}
`;

export type Ground = Readonly<{ group: Group; blades: GrassBlades; material: MeshStandardMaterial; concrete: Surface; surfaces: Texture; cover: Texture }>;

type GroundSource = Readonly<{ terrain: HeightGrid; aerial: Texture; indoors: IndoorCells }>;

export async function createGround(map: MapPackage, { terrain, aerial, indoors }: GroundSource, random: Random): Promise<Ground> {
  const [coverMap, roadsMap] = [pictureSoon(map.groundUrl), pictureSoon(map.roadsUrl)];
  const [sidewalk, asphalt] = await Promise.all([loadSurface("sidewalk"), loadSurface("asphalt")]);
  for (const texture of [coverMap, roadsMap]) texture.anisotropy = 16;
  const area = asRectangle(map.summary.areaMeters);
  const material = new MeshStandardMaterial({ name: GROUND_NAME, roughness: 0.93, side: DoubleSide });
  const uniforms = madeOnce(() => ({
    uAerialMap: { value: aerial },
    uCoverMap: { value: coverMap },
    uRoadsMap: { value: roadsMap },
    uLayMap: { value: layTexture(map.summary) },
    uBrickMap: { value: brickTexture(map.summary) },
    ...patternUniforms(map.summary),
    uLawnFar: { value: linearColor(LAWN_COLORS.body) },
    uLawnMap: { value: createLawnTexture(random) },
    uLawnTile: { value: LAWN_TILE_METERS },
    uSidewalkMap: { value: sidewalk.color },
    uSidewalkGain: { value: sidewalk.gain },
    uSidewalkTile: { value: sidewalk.tileMeters },
    uAsphaltMap: { value: asphalt.color },
    uAsphaltNormal: { value: asphalt.normal },
    uAsphaltGain: { value: asphalt.gain },
    uAsphaltTile: { value: asphalt.tileMeters },
    uWaterLevel: { value: map.summary.waterLevel },
    uArea: { value: area },
    uAerial: { value: asRectangle(map.summary.aerialMeters) },
  }));
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms());
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSpot;\nvarying float vHeight;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 grounded = modelMatrix * vec4(position, 1.0);\nvSpot = grounded.xz;\nvHeight = grounded.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", FRAGMENT_HEADER)
      .replace("#include <map_fragment>", GROUND_GLSL)
      .replace("#include <normal_fragment_begin>", RELIEF_GLSL)
      .replace("#include <lights_fragment_end>", skyThroughBlades("lawnShare"));
  };
  const blades = createGrassBlades({ area, coverMap, indoors: maskTexture(indoors.bytes, indoors), heightsCentimeters: map.terrain, aerial, aerialArea: asRectangle(map.summary.aerialMeters) }, random);
  return { group: (await createTerrain(terrain, material)).add(createSurroundings(terrain, material)), blades, material, concrete: sidewalk, surfaces: roadsMap, cover: coverMap };
}

export function madeOnce<Thing>(make: () => Thing): () => Thing {
  let made: Readonly<{ thing: Thing }> | undefined;
  return () => (made ??= { thing: make() }).thing;
}

function layTexture({ lines, areaMeters }: MapPackage["summary"]): DataTexture {
  const { bytes, columns, rows } = layOfPaving(lines, areaMeters);
  const texture = new DataTexture(bytes, columns, rows);
  texture.needsUpdate = true;
  return texture;
}

function patternUniforms({ brickPatterns }: MapPackage["summary"]): Readonly<{ uPatternMap: { value: DataTexture }; uPatternSlabs: { value: DataTexture }; uPatternArea: { value: Vector4 } }> {
  const { bytes, slabs, columns, rows, reach } = planBrickPatterns(brickPatterns);
  const texture = new DataTexture(bytes, columns, rows);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return { uPatternMap: { value: texture }, uPatternSlabs: { value: maskTexture(slabs, { columns, rows }) }, uPatternArea: { value: asRectangle(reach) } };
}

function brickTexture({ lines, areaMeters }: MapPackage["summary"]): DataTexture {
  const { bytes, columns, rows } = brickRoads(lines, areaMeters);
  return maskTexture(bytes, { columns, rows });
}

function maskTexture(bytes: Uint8Array<ArrayBuffer>, { columns, rows }: Readonly<{ columns: number; rows: number }>): DataTexture {
  const texture = new DataTexture(bytes, columns, rows, RedFormat);
  texture.unpackAlignment = 1;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const asRectangle = ({ west, east, north, south }: Area): Vector4 => new Vector4(west, north, east - west, south - north);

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
