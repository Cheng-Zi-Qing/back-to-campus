import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from "three";
import type { Material } from "three";
import type { Surface } from "../assets/materials/loadSurface";
import type { Deck } from "./bridges";

export type Quay = readonly (readonly [x: number, top: number, z: number])[];
export type Spot = readonly [x: number, y: number, z: number];
type Station = Readonly<{ front: Spot; back: Spot; toWater: Spot; along: number }>;
export type Vertex = Readonly<{ spot: Spot; normal: Spot; along: number }>;
type QuayLook = Readonly<{ waterLevel: number; paving: Material; concrete: Surface }>;

const OVERHANG = 0.9;
const DEPTH = 3.1;
const LIFT = 0.03;
const FOOTING = 3;
const UP: Spot = [0, 1, 0];

export function createQuays(quays: readonly Quay[], { waterLevel, paving, concrete }: QuayLook): Group {
  const group = new Group();
  if (quays.length === 0) return group;
  const wall = wallMaterial(concrete, waterLevel);
  for (const quay of quays) {
    const stations = stationsOf(quay);
    group.add(shadowed(topGeometry(stations), paving), shadowed(faceGeometry(stations, waterLevel - FOOTING), wall));
  }
  return group;
}

export const quayDecks = (quays: readonly Quay[]): Deck[] =>
  quays.map((quay) => ({
    kind: "path",
    width: DEPTH + OVERHANG,
    points: stationsOf(quay).map(({ front, back }) => ({ x: (front[0] + back[0]) / 2, y: front[1], z: (front[2] + back[2]) / 2 })),
  }));

function stationsOf(quay: Quay): Station[] {
  const lengths = quay.map(([x, , z], index) => {
    const [beforeX, , beforeZ] = quay[index - 1] ?? [x, 0, z];
    return Math.hypot(x - beforeX, z - beforeZ);
  });
  return quay.map(([x, top, z], index) => {
    const [fromX, , fromZ] = quay[index - 1] ?? [x, top, z];
    const [toX, , toZ] = quay[index + 1] ?? [x, top, z];
    const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
    const toWater: Spot = [(fromZ - toZ) / length, 0, (toX - fromX) / length];
    const at = (out: number): Spot => [x + toWater[0] * out, top + LIFT, z + toWater[2] * out];
    return { front: at(OVERHANG), back: at(-DEPTH), toWater, along: lengths.slice(0, index + 1).reduce((sum, step) => sum + step, 0) };
  });
}

function topGeometry(stations: readonly Station[]): BufferGeometry {
  const vertex = (spot: Spot, along: number): Vertex => ({ spot, normal: UP, along });
  return sheet(spans(stations).map(([from, to]) => [vertex(from.back, from.along), vertex(from.front, from.along), vertex(to.front, to.along), vertex(to.back, to.along)]));
}

function faceGeometry(stations: readonly Station[], bottom: number): BufferGeometry {
  const sunk = ([x, , z]: Spot): Spot => [x, bottom, z];
  const front = spans(stations).map(([from, to]) => {
    const vertex = (station: Station, spot: Spot): Vertex => ({ spot, normal: station.toWater, along: station.along });
    return [vertex(from, from.front), vertex(from, sunk(from.front)), vertex(to, sunk(to.front)), vertex(to, to.front)] as const;
  });
  const ends = [stations[0], stations.at(-1)].flatMap((station, index) => {
    if (station === undefined) return [];
    const outward = index === 0 ? 1 : -1;
    const normal: Spot = [-station.toWater[2] * outward, 0, station.toWater[0] * outward];
    const vertex = (spot: Spot, along: number): Vertex => ({ spot, normal, along });
    return [[vertex(station.back, 0), vertex(sunk(station.back), 0), vertex(sunk(station.front), DEPTH + OVERHANG), vertex(station.front, DEPTH + OVERHANG)] as const];
  });
  return sheet([...front, ...ends]);
}

const spans = (stations: readonly Station[]) => stations.slice(1).flatMap((to, index) => {
  const from = stations[index];
  return from === undefined ? [] : [[from, to] as const];
});

export function sheet(quads: readonly (readonly [Vertex, Vertex, Vertex, Vertex])[]): BufferGeometry {
  const vertices = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(vertices.flatMap(({ spot }) => spot), 3))
    .setAttribute("normal", new Float32BufferAttribute(vertices.flatMap(({ normal }) => normal), 3))
    .setAttribute("uv", new Float32BufferAttribute(vertices.flatMap(({ along, spot }) => [along, spot[1]]), 2));
}

function shadowed(geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function wallMaterial({ color, gain, tileMeters }: Surface, waterLevel: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uStone: { value: color }, uStoneGain: { value: gain }, uWaterLevel: { value: waterLevel } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vWall;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;\nuniform sampler2D uStone;\nuniform vec3 uStoneGain;\nuniform float uWaterLevel;")
      .replace("#include <map_fragment>", WALL_COLOUR.replaceAll("TILE", tileMeters.toFixed(2)));
  };
  return material;
}

const WALL_COLOUR = `
float blotch = texture2D(uStone, vWall / 23.0).g / max(texture2D(uStone, vWall / 23.0, 8.0).g, 0.01);
float streak = texture2D(uStone, vec2(vWall.x / 2.7, vWall.y / 40.0)).g / max(texture2D(uStone, vWall / 40.0, 8.0).g, 0.01);
float above = vWall.y - uWaterLevel + (blotch - 1.0) * 0.5;
float joint = abs(fract(vWall.x / 6.0) - 0.5) * 6.0;
float seam = 1.0 - 0.55 * smoothstep(2.97, 2.99, joint);
float wet = 1.0 - smoothstep(0.1, 0.55, above);
vec3 stone = texture2D(uStone, vWall / TILE).rgb * uStoneGain;
diffuseColor.rgb = stone * mix(0.75, 1.2, clamp(blotch * 0.5, 0.0, 1.0)) * mix(0.8, 1.05, clamp(streak * 0.5, 0.0, 1.0)) * seam * mix(vec3(1.0), vec3(0.42, 0.46, 0.36), wet);`;
