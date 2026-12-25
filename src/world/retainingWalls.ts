import { DoubleSide, Group, Mesh, MeshStandardMaterial } from "three";
import type { BufferGeometry, Material } from "three";
import type { SurfaceTextures } from "../architecture/stoneTextures";
import type { Surface } from "../assets/materials/loadSurface";
import type { Deck } from "./bridges";
import { sheet, wallMaterial } from "./quays";
import type { Spot, Vertex } from "./quays";
import type { Ring } from "./rings";

export type RetainingWall = Readonly<{ look: "stone" | "concrete"; stations: readonly (readonly [x: number, foot: number, top: number, z: number, bank: number, apron: number])[] }>;
type Station = Readonly<{ x: number; z: number; foot: number; top: number; bank: number; along: number; back: readonly [x: number, z: number] }>;
type WallLook = Readonly<{ ground: Material; concrete: Surface; stone: SurfaceTextures }>;

const THICKNESS = 0.35;
const FILL_DEPTH = 2.9;
const LIP = 0.08;
const FILL_LIFT = 0.02;
const FOOTING = 0.6;
const DRY = -1000;
const UP: Spot = [0, 1, 0];

export function createRetainingWalls(walls: readonly RetainingWall[], { ground, concrete, stone }: WallLook): Group {
  const group = new Group();
  if (walls.length === 0) return group;
  const faces: Readonly<Record<RetainingWall["look"], Material>> = {
    concrete: wallMaterial(concrete, DRY),
    stone: new MeshStandardMaterial({ map: stone.color, bumpMap: stone.relief, bumpScale: 5, color: 0xb9b4a6, roughness: 0.95, side: DoubleSide }),
  };
  for (const { look, stations } of walls.map((wall) => ({ look: wall.look, stations: stationsOf(wall) }))) {
    group.add(shadowed(masonry(stations), faces[look]), shadowed(fill(stations), ground));
  }
  return group;
}

export const retainingWallDecks = (walls: readonly RetainingWall[]): Deck[] =>
  walls.map((wall) => ({
    kind: "path",
    width: FILL_DEPTH,
    points: stationsOf(wall).map(({ x, z, top, bank, back }) => ({ x: x + back[0] * FILL_DEPTH / 2, y: top + bank * FILL_DEPTH / 2 + FILL_LIFT, z: z + back[1] * FILL_DEPTH / 2 })),
  }));

export const retainingWallRings = (walls: readonly RetainingWall[]): Ring[] =>
  walls.flatMap((wall) => spans(stationsOf(wall)).map(([from, to]) => [planAt(from, 0), planAt(to, 0), planAt(to, THICKNESS), planAt(from, THICKNESS)]));

const planAt = ({ x, z, back }: Station, depth: number): readonly [number, number] => [x + back[0] * depth, z + back[1] * depth];
const spotAt = (station: Station, depth: number, y: number): Spot => [planAt(station, depth)[0], y, planAt(station, depth)[1]];

function stationsOf({ stations }: RetainingWall): Station[] {
  const lengths = stations.map(([x, , , z], index) => {
    const [beforeX, , , beforeZ] = stations[index - 1] ?? [x, 0, 0, z];
    return Math.hypot(x - beforeX, z - beforeZ);
  });
  return stations.map(([x, foot, top, z, bank], index) => {
    const [fromX, , , fromZ] = stations[index - 1] ?? [x, 0, 0, z];
    const [toX, , , toZ] = stations[index + 1] ?? [x, 0, 0, z];
    const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
    return { x, z, foot, top, bank, along: lengths.slice(0, index + 1).reduce((sum, step) => sum + step, 0), back: [(toZ - fromZ) / length, (fromX - toX) / length] };
  });
}

function masonry(stations: readonly Station[]): BufferGeometry {
  const outer = spans(stations).flatMap(([from, to]) => {
    const face = (station: Station, y: number): Vertex => ({ spot: spotAt(station, 0, y), normal: [-station.back[0], 0, -station.back[1]], along: station.along });
    const cap = (station: Station, depth: number): Vertex => ({ spot: spotAt(station, depth, station.top + LIP), normal: UP, along: station.along });
    const rear = (station: Station, y: number): Vertex => ({ spot: spotAt(station, THICKNESS, y), normal: [station.back[0], 0, station.back[1]], along: station.along });
    return [
      [face(from, from.top + LIP), face(from, from.foot - FOOTING), face(to, to.foot - FOOTING), face(to, to.top + LIP)],
      [cap(from, THICKNESS), cap(from, 0), cap(to, 0), cap(to, THICKNESS)],
      [rear(from, from.top + LIP), rear(from, from.top - FOOTING), rear(to, to.top - FOOTING), rear(to, to.top + LIP)],
    ] as const;
  });
  const ends = [stations[0], stations.at(-1)].flatMap((station, index) => {
    if (station === undefined) return [];
    const outward = index === 0 ? 1 : -1;
    const normal: Spot = [station.back[1] * outward, 0, -station.back[0] * outward];
    const corner = (depth: number, y: number): Vertex => ({ spot: spotAt(station, depth, y), normal, along: station.along + depth });
    return [[corner(FILL_DEPTH, station.top + station.bank * FILL_DEPTH), corner(FILL_DEPTH, station.foot - FOOTING), corner(0, station.foot - FOOTING), corner(0, station.top + LIP)] as const];
  });
  return sheet([...outer, ...ends]);
}

const fill = (stations: readonly Station[]): BufferGeometry =>
  sheet(spans(stations).map(([from, to]) => {
    const vertex = (station: Station, depth: number): Vertex => ({ spot: spotAt(station, depth, station.top + station.bank * depth + FILL_LIFT), normal: UP, along: station.along });
    return [vertex(from, FILL_DEPTH), vertex(from, THICKNESS), vertex(to, THICKNESS), vertex(to, FILL_DEPTH)] as const;
  }));

const spans = (stations: readonly Station[]) => stations.slice(1).flatMap((to, index) => {
  const from = stations[index];
  return from === undefined ? [] : [[from, to] as const];
});

function shadowed(geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
