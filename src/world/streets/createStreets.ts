import { BufferGeometry, Float32BufferAttribute, Group, LOD, Mesh, Object3D } from "three";
import type { Material } from "three";
import type { Surface } from "../../assets/materials/loadSurface";
import { requirePresent } from "../../invariant";
import { groupIntoChunks, reachOfChunk } from "../chunks";
import type { Piece } from "../growth";
import { trimmedAtBricks } from "../brickPatterns";
import type { HeightGrid } from "../heightGrid";
import type { MapSummary } from "../mapPackage";
import { middleOf } from "../rings";
import type { Ring } from "../rings";
import { drapedHeight } from "./drape";
import type { HeightAt } from "./drape";
import { indexRamps, KERB, planKerb } from "./kerbs";
import { planJoints } from "./planJoints";
import type { Joint } from "./planJoints";
import { planMarkings } from "./planMarkings";
import { planStalls } from "./planStalls";
import type { Stripe } from "./planMarkings";
import { stationsAlong, subdivide } from "./ribbon";
import { jointMaterial, kerbMaterial, paintMaterial } from "./streetMaterials";

const CHUNK_METERS = 400;
const SEEN_METERS = 420;
const PAINT_LIFT = 0.012;
const FILL_LIFT = 0.008;
const JOINT_LIFT = 0.006;
const JOINT = { sealed: [0.045, 0.045, 0.05], sawn: [0.13, 0.12, 0.11] } as const;
const PAINT_STEP = 1;
const EDGE_TUCK = 0.06;
const KERB_BATTER = 0.02;
export const PAINT = { white: [0.62, 0.61, 0.57], yellow: [0.62, 0.4, 0.07], blue: [0.06, 0.2, 0.52] } as const;

type Spot = readonly [number, number, number];
type Sheet = { positions: number[]; normals: number[]; colors: number[] };
type Chunk = { kerb: Sheet; verge: Sheet; paint: Sheet; joint: Sheet };
type StreetGround = Readonly<{ terrain: HeightGrid; groundMaterial: Material; concrete: Surface }>;

export function createStreets({ kerbs, ramps, lines, stalls, brickPatterns }: MapSummary, { terrain, groundMaterial, concrete }: StreetGround): Piece[] {
  const heightAt = drapedHeight(terrain);
  const trimmed = trimmedAtBricks(brickPatterns);
  const offBricks = <Line extends Readonly<{ points: Ring }>>(drawn: readonly Line[]): Line[] => drawn.flatMap((line) => trimmed(line.points).map((points) => ({ ...line, points })));
  const rampIndex = indexRamps(ramps);
  const materials = { kerb: kerbMaterial(concrete), verge: groundMaterial, paint: paintMaterial(), joint: jointMaterial() };
  const piecesOf = <Item>(items: readonly Item[], pointsOf: (item: Item) => Ring, add: (item: Item, chunkAt: ChunkAt) => void): Piece[] =>
    groupIntoChunks(items, CHUNK_METERS, (item) => middleOf(pointsOf(item))).map(({ x, z, items: members }) => ({ x, z, reach: reachOfChunk(CHUNK_METERS), build: () => {
      const chunks = new Map<string, Chunk>();
      for (const item of members) add(item, chunkFinder(chunks));
      return [...chunks].map(([key, chunk]) => createChunk(key, chunk, materials));
    } }));
  return [
    ...piecesOf(kerbs, (kerb) => kerb, (kerb, chunkAt) => addKerb(planKerb(kerb, rampIndex), heightAt, chunkAt)),
    ...piecesOf([...offBricks(planMarkings(lines)), ...planStalls(stalls)], ({ points }) => points, (stripe, chunkAt) => addStripe(stripe, heightAt, chunkAt)),
    ...piecesOf(offBricks(planJoints(lines)), ({ points }) => points, (joint, chunkAt) => addJoint(joint, heightAt, chunkAt)),
  ];
}

type ChunkAt = (x: number, z: number) => Chunk;

const chunkFinder = (chunks: Map<string, Chunk>): ChunkAt => (x, z) => {
  const key = `${Math.floor(x / CHUNK_METERS)},${Math.floor(z / CHUNK_METERS)}`;
  const chunk = chunks.get(key) ?? { kerb: emptySheet(), verge: emptySheet(), paint: emptySheet(), joint: emptySheet() };
  chunks.set(key, chunk);
  return chunk;
};

const emptySheet = (): Sheet => ({ positions: [], normals: [], colors: [] });

function addKerb(stations: ReturnType<typeof planKerb>, heightAt: HeightAt, chunkAt: ChunkAt): void {
  const sections = stations.map(({ x, z, sideX, sideZ, rise }) => {
    const at = (out: number, above: number): Spot => [x + sideX * out, heightAt(x + sideX * out, z + sideZ * out) + above, z + sideZ * out];
    const back = KERB_BATTER + KERB.width;
    return { foot: at(0, -EDGE_TUCK), lip: at(KERB_BATTER, rise), back: at(back, rise), end: at(back + KERB.verge, -EDGE_TUCK), face: [-sideX, 0.12, -sideZ] as Spot };
  });
  sections.slice(1).forEach((to, index) => {
    const from = requirePresent(sections[index], "kerb section");
    const { kerb, verge } = chunkAt(from.foot[0], from.foot[2]);
    addQuad(kerb, [from.foot, to.foot, to.lip, from.lip], { normals: [from.face, to.face, to.face, from.face] });
    addQuad(kerb, [from.lip, to.lip, to.back, from.back], {});
    addQuad(verge, [from.back, to.back, to.end, from.end], {});
  });
}

function addStripe({ points, width, color }: Stripe, heightAt: HeightAt, chunkAt: ChunkAt): void {
  addBand({ points, width, lift: color === "blue" ? FILL_LIFT : PAINT_LIFT, color: PAINT[color] }, heightAt, (x, z) => chunkAt(x, z).paint);
}

function addJoint({ points, width, isSealed }: Joint, heightAt: HeightAt, chunkAt: ChunkAt): void {
  addBand({ points, width, lift: JOINT_LIFT, color: isSealed ? JOINT.sealed : JOINT.sawn }, heightAt, (x, z) => chunkAt(x, z).joint);
}

type Band = Readonly<{ points: Ring; width: number; lift: number; color: Spot }>;

function addBand({ points, width, lift, color }: Band, heightAt: HeightAt, sheetAt: (x: number, z: number) => Sheet): void {
  const edges = stationsAlong(subdivide(points, PAINT_STEP)).map(({ x, z, sideX, sideZ }) =>
    [-width / 2, width / 2].map((out): Spot => [x + sideX * out, heightAt(x + sideX * out, z + sideZ * out) + lift, z + sideZ * out]),
  );
  edges.slice(1).forEach(([toLeft, toRight], index) => {
    const [fromLeft, fromRight] = requirePresent(edges[index], "stripe edge");
    if (fromLeft === undefined || fromRight === undefined || toLeft === undefined || toRight === undefined) return;
    addQuad(sheetAt(fromLeft[0], fromLeft[2]), [fromLeft, toLeft, toRight, fromRight], { color });
  });
}

const UP: Spot = [0, 1, 0];
const PLAIN: Spot = [1, 1, 1];

function addQuad(sheet: Sheet, [a, b, c, d]: readonly [Spot, Spot, Spot, Spot], { normals = [UP, UP, UP, UP], color = PLAIN }: Readonly<{ normals?: readonly [Spot, Spot, Spot, Spot]; color?: Spot }>): void {
  const [na, nb, nc, nd] = normals;
  sheet.positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  sheet.normals.push(...na, ...nb, ...nc, ...na, ...nc, ...nd);
  for (let corner = 0; corner < 6; corner++) sheet.colors.push(...color);
}

function createChunk(key: string, chunk: Chunk, materials: Readonly<Record<keyof Chunk, Material>>): LOD {
  const [column = 0, row = 0] = key.split(",").map(Number);
  const [x, z] = [(column + 0.5) * CHUNK_METERS, (row + 0.5) * CHUNK_METERS];
  const near = new Group();
  for (const part of ["kerb", "verge", "joint", "paint"] as const) {
    const { positions, normals, colors } = chunk[part];
    if (positions.length === 0) continue;
    const geometry = new BufferGeometry()
      .setAttribute("position", new Float32BufferAttribute(positions, 3))
      .setAttribute("normal", new Float32BufferAttribute(normals, 3))
      .setAttribute("color", new Float32BufferAttribute(colors, 3));
    const mesh = new Mesh(geometry.translate(-x, 0, -z), materials[part]);
    mesh.receiveShadow = true;
    near.add(mesh);
  }
  const levels = new LOD();
  levels.position.set(x, 0, z);
  return levels.addLevel(near, 0).addLevel(new Object3D(), SEEN_METERS);
}

