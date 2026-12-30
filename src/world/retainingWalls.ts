import { BoxGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { BufferGeometry, Material } from "three";
import type { SurfaceTextures } from "../architecture/stoneTextures";
import type { Surface } from "../assets/materials/loadSurface";
import { deckSurface } from "./deckSurface";
import type { Deck } from "./bridges";
import type { HeightGrid } from "./heightGrid";
import { sheet, wallMaterial } from "./quays";
import type { Spot, Vertex } from "./quays";
import type { Ring } from "./rings";

export type RetainingWall = Readonly<{ look: "stone" | "concrete" | "brick" | "whitewash"; hasRailing?: boolean; railing?: "galvanized" | "black"; fill?: number; stations: readonly (readonly [x: number, foot: number, top: number, z: number, bank: number, apron: number])[] }>;
type Station = Readonly<{ x: number; z: number; foot: number; top: number; bank: number; fill: number; along: number; back: readonly [x: number, z: number] }>;
type WallLook = Readonly<{ ground: Material; concrete: Surface; stone: SurfaceTextures; brick: Material }>;

const THICKNESS = 0.35;
const USUAL_FILL = 2.9;
const LIP = 0.08;
const FILL_LIFT = 0.02;
const FOOTING = 0.6;
const DRY = -1000;
const RAILING = { high: 1, middle: 0.5, thick: 0.05, inset: 0.15 } as const;
const RAILING_COLORS = { galvanized: 0xb4b9ba, black: 0x2a2c2d } as const;
const WHITEWASH = 0xd3d2ca;
const UP: Spot = [0, 1, 0];

export function createRetainingWalls(walls: readonly RetainingWall[], { ground, concrete, stone, brick }: WallLook): Group {
  const group = new Group();
  if (walls.length === 0) return group;
  const faces: Readonly<Record<RetainingWall["look"], Material>> = {
    brick,
    concrete: wallMaterial(concrete, DRY),
    whitewash: new MeshStandardMaterial({ color: WHITEWASH, roughness: 0.95, side: DoubleSide }),
    stone: new MeshStandardMaterial({ map: stone.color, bumpMap: stone.relief, bumpScale: 5, color: 0xb9b4a6, roughness: 0.95, side: DoubleSide }),
  };
  for (const { look, stations } of walls.map((wall) => ({ look: wall.look, stations: stationsOf(wall) }))) {
    group.add(shadowed(masonry(stations), faces[look]), shadowed(caps(stations), look === "brick" || look === "whitewash" ? faces.concrete : faces[look]), shadowed(fill(stations), ground));
  }
  for (const [railing, color] of Object.entries(RAILING_COLORS)) {
    const railed = walls.filter((wall) => wall.hasRailing && (wall.railing ?? "galvanized") === railing).map(stationsOf);
    if (railed.length > 0) group.add(railings(railed, color));
  }
  return group;
}

export const retainingWallMasonry = (walls: readonly RetainingWall[]): BufferGeometry[] => walls.map(stationsOf).flatMap((stations) => [masonry(stations), caps(stations)]);

export const retainingWallDecks = (walls: readonly RetainingWall[]): Deck[] =>
  walls.map((wall) => ({
    kind: "path",
    width: wall.fill ?? USUAL_FILL,
    points: stationsOf(wall).map(({ x, z, top, bank, fill, back }) => ({ x: x + back[0] * fill / 2, y: top + bank * fill / 2 + FILL_LIFT, z: z + back[1] * fill / 2 })),
  }));

export function withFilledGround(terrain: HeightGrid, walls: readonly RetainingWall[]): HeightGrid {
  const fills = retainingWallDecks(walls).map(deckSurface);
  return { ...terrain, heightAt: (x, z) => fills.reduce((height, fill) => Math.max(height, fill(x, z) ?? height), terrain.heightAt(x, z)) };
}

export const retainingWallObstacles = (walls: readonly RetainingWall[]): readonly Readonly<{ ring: Ring; top: number }>[] =>
  walls.flatMap((wall) => spans(stationsOf(wall)).map(([from, to]) => ({ ring: [planAt(from, 0), planAt(to, 0), planAt(to, THICKNESS), planAt(from, THICKNESS)], top: Math.max(from.top, to.top) })));

export const retainingWallRings = (walls: readonly RetainingWall[]): Ring[] => retainingWallObstacles(walls).map(({ ring }) => ring);

const planAt = ({ x, z, back }: Station, depth: number): readonly [number, number] => [x + back[0] * depth, z + back[1] * depth];
const spotAt = (station: Station, depth: number, y: number): Spot => [planAt(station, depth)[0], y, planAt(station, depth)[1]];

function stationsOf({ stations, fill = USUAL_FILL }: RetainingWall): Station[] {
  const lengths = stations.map(([x, , , z], index) => {
    const [beforeX, , , beforeZ] = stations[index - 1] ?? [x, 0, 0, z];
    return Math.hypot(x - beforeX, z - beforeZ);
  });
  return stations.map(([x, foot, top, z, bank], index) => {
    const [fromX, , , fromZ] = stations[index - 1] ?? [x, 0, 0, z];
    const [toX, , , toZ] = stations[index + 1] ?? [x, 0, 0, z];
    const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
    return { x, z, foot, top, bank, fill, along: lengths.slice(0, index + 1).reduce((sum, step) => sum + step, 0), back: [(toZ - fromZ) / length, (fromX - toX) / length] };
  });
}

function masonry(stations: readonly Station[]): BufferGeometry {
  const outer = spans(stations).flatMap(([from, to]) => {
    const face = (station: Station, y: number): Vertex => ({ spot: spotAt(station, 0, y), normal: [-station.back[0], 0, -station.back[1]], along: station.along });
    const rear = (station: Station, y: number): Vertex => ({ spot: spotAt(station, THICKNESS, y), normal: [station.back[0], 0, station.back[1]], along: station.along });
    return [
      [face(from, from.top + LIP), face(from, from.foot - FOOTING), face(to, to.foot - FOOTING), face(to, to.top + LIP)],
      [rear(from, from.top + LIP), rear(from, from.top - FOOTING), rear(to, to.top - FOOTING), rear(to, to.top + LIP)],
    ] as const;
  });
  const ends = [stations[0], stations.at(-1)].flatMap((station, index) => {
    if (station === undefined) return [];
    const outward = index === 0 ? 1 : -1;
    const normal: Spot = [station.back[1] * outward, 0, -station.back[0] * outward];
    const corner = (depth: number, y: number): Vertex => ({ spot: spotAt(station, depth, y), normal, along: station.along + depth });
    return [[corner(THICKNESS, station.top + LIP), corner(THICKNESS, station.foot - FOOTING), corner(0, station.foot - FOOTING), corner(0, station.top + LIP)] as const,
      [corner(station.fill, station.top + station.bank * station.fill), corner(station.fill, station.foot - FOOTING), corner(THICKNESS, station.foot - FOOTING), corner(THICKNESS, station.top + station.bank * THICKNESS)] as const];
  });
  return sheet([...outer, ...ends]);
}

const caps = (stations: readonly Station[]): BufferGeometry =>
  sheet(spans(stations).map(([from, to]) => {
    const vertex = (station: Station, depth: number): Vertex => ({ spot: spotAt(station, depth, station.top + LIP), normal: UP, along: station.along });
    return [vertex(from, THICKNESS), vertex(from, 0), vertex(to, 0), vertex(to, THICKNESS)] as const;
  }));

const fill = (stations: readonly Station[]): BufferGeometry =>
  sheet(spans(stations).map(([from, to]) => [fillTop(from, from.fill), fillTop(from, THICKNESS), fillTop(to, THICKNESS), fillTop(to, to.fill)] as const));

const fillTop = (station: Station, depth: number): Vertex => ({ spot: spotAt(station, depth, station.top + station.bank * depth + FILL_LIFT), normal: UP, along: station.along });

const upright = (station: Station): Matrix4 => {
  const [x, y, z] = spotAt(station, RAILING.inset, station.top + LIP + RAILING.high / 2);
  return new Matrix4().makeTranslation(x, y, z).scale(new Vector3(RAILING.thick, RAILING.high, RAILING.thick));
};

function barBetween(from: Station, to: Station, height: number): Matrix4 {
  const [start, end] = [from, to].map((station) => new Vector3(...spotAt(station, RAILING.inset, station.top + LIP + height))) as [Vector3, Vector3];
  const along = end.clone().sub(start);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), along.clone().normalize());
  return new Matrix4().compose(start.add(end).multiplyScalar(0.5), turn, new Vector3(along.length() + RAILING.thick, RAILING.thick, RAILING.thick));
}

function railings(walls: readonly (readonly Station[])[], color: number): InstancedMesh {
  const bars = walls.flatMap((stations) => [
    ...stations.filter((_, index) => index % 2 === 0 || index === stations.length - 1).map(upright),
    ...spans(stations).flatMap(([from, to]) => [RAILING.middle, RAILING.high].map((height) => barBetween(from, to, height))),
  ]);
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4 }), bars.length);
  bars.forEach((bar, index) => mesh.setMatrixAt(index, bar));
  mesh.castShadow = true;
  return mesh;
}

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
