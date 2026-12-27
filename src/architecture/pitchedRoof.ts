import { Float32BufferAttribute, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { addEaveBoards } from "./eaveBoards";
import type { Eave } from "./eaveBoards";
import { frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { addPlainWall, cornersOf } from "./parapetBlock";
import { LAID_UV, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";
import { addGablePeak } from "./romanesque";
import { addWindowedWall } from "./windowedBlock";

export type PitchedRoof = Readonly<{ plot: Plot; ridge: "x" | "z"; eaves: number; peak: number; overhang: number; material: FacadeMaterial; eave?: Eave }>;
export type PointedRoof = Readonly<{ corners: readonly PlanPoint[]; eaves: number; peak: number; material: FacadeMaterial; eave?: Eave }>;
export type Dormer = Readonly<{ plot: Plot; side: Side; foot: number; top: number; peak: number; roof: FacadeMaterial; front?: FacadeMaterial }>;
export type Slope = readonly [eaveStart: Vector3, eaveEnd: Vector3, topEnd: Vector3, topStart: Vector3];

export function slopeGeometry(slope: Slope): BufferGeometry {
  const [start, end, topEnd] = slope;
  const isFacingUp = end.clone().sub(start).cross(topEnd.clone().sub(start)).y > 0;
  const corner = ({ x, y, z }: Vector3) => [x, y, z] as const;
  const [a, b, c, d] = slope;
  const geometry = quadsGeometry([isFacingUp ? [corner(a), corner(b), corner(c), corner(d)] : [corner(b), corner(a), corner(d), corner(c)]]);
  const along = end.clone().sub(start).normalize();
  const position = geometry.getAttribute("position");
  const uvs = Array.from({ length: position.count }, (_, vertex) => {
    const reach = new Vector3().fromBufferAttribute(position, vertex).sub(start);
    const course = reach.dot(along);
    return [course, reach.addScaledVector(along, -course).length()];
  }).flat();
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.userData[LAID_UV] = true;
  return geometry;
}

export function addPitchedRoof(kit: Kit, { plot: { x, z }, ridge, eaves, peak, overhang, material, eave }: PitchedRoof): void {
  const [across, along] = ridge === "z" ? [x, z] : [z, x];
  const middle = (across[0] + across[1]) / 2;
  const drop = (overhang * (peak - eaves)) / (middle - across[0]);
  const spot = (aside: number, y: number, far: number): Vector3 => (ridge === "z" ? new Vector3(aside, y, far) : new Vector3(far, y, aside));
  for (const edge of [across[0] - overhang, across[1] + overhang]) {
    kit.add(material, slopeGeometry([spot(edge, eaves - drop, along[0]), spot(edge, eaves - drop, along[1]), spot(middle, peak, along[1]), spot(middle, peak, along[0])]));
  }
  if (eave === undefined) return;
  const outline = cornersOf({ x: ridge === "z" ? [x[0] - overhang, x[1] + overhang] : x, z: ridge === "z" ? z : [z[0] - overhang, z[1] + overhang] });
  addEaveBoards(kit, { outline, eaves: eaves - drop, eave, edges: ridge === "z" ? [1, 3] : [0, 2] });
}

export function addPointedRoof(kit: Kit, { corners, eaves, peak, material, eave }: PointedRoof): void {
  const tip = new Vector3(corners.reduce((sum, { x }) => sum + x, 0) / corners.length, peak, corners.reduce((sum, { z }) => sum + z, 0) / corners.length);
  corners.forEach(({ x, z }, index) => {
    const next = requirePresent(corners[(index + 1) % corners.length], "next corner");
    kit.add(material, slopeGeometry([new Vector3(next.x, eaves, next.z), new Vector3(x, eaves, z), tip, tip]));
  });
  if (eave !== undefined) addEaveBoards(kit, { outline: corners, eaves, eave });
}

export type HippedRoof = Readonly<{ base: readonly PlanPoint[]; crown: readonly PlanPoint[]; eaves: number; top: number; material: FacadeMaterial; eave?: Eave }>;

export function addHippedRoof(kit: Kit, { base, crown, eaves, top, material, eave }: HippedRoof): void {
  const spot = (outline: readonly PlanPoint[], index: number, y: number): Vector3 => {
    const { x, z } = requirePresent(outline[index % outline.length], "roof corner");
    return new Vector3(x, y, z);
  };
  base.forEach((_, index) => kit.add(material, slopeGeometry([spot(base, index + 1, eaves), spot(base, index, eaves), spot(crown, index, top), spot(crown, index + 1, top)])));
  if (eave !== undefined) addEaveBoards(kit, { outline: base, eaves, eave });
}

const SIDE_NAMES = ["north", "east", "south", "west"] as const;
const WINDOW_EDGE = { aside: 0.25, below: 0.25, above: 0.2 } as const;

export function addDormer(kit: Kit, { plot, side, foot, top, peak, roof, front: casing = "paleMetal" }: Dormer): void {
  const front = frameOf(plot, side);
  const opening = { x: front.width / 2, bottom: foot + WINDOW_EDGE.below, width: front.width - 2 * WINDOW_EDGE.aside, height: top - foot - WINDOW_EDGE.below - WINDOW_EDGE.above };
  addWindowedWall(kit, front, { foot, top, wall: casing, trim: casing, windows: [{ opening, panes: [3, 4] }] });
  for (const cheek of SIDE_NAMES.filter((name) => name !== side)) addPlainWall(kit, frameOf(plot, cheek), { bottom: foot, top, material: roof });
  addGablePeak(kit, front, { base: top, peak: peak - 0.12, coping: casing, wall: casing });
  addPitchedRoof(kit, { plot, ridge: side === "north" || side === "south" ? "z" : "x", eaves: top, peak, overhang: 0.12, material: roof });
}

export type HippedQuad = Readonly<{ corners: readonly [PlanPoint, PlanPoint, PlanPoint, PlanPoint]; eaves: number; pitch: number; material: FacadeMaterial; eave?: Eave }>;

export function addHippedQuad(kit: Kit, { corners, eaves, pitch, material, eave }: HippedQuad): void {
  const [a, b, c, d] = corners.map(({ x, z }) => new Vector3(x, 0, z)) as [Vector3, Vector3, Vector3, Vector3];
  const isLongFromAToB = a.distanceTo(b) > b.distanceTo(c);
  const [nearEnd, farEnd] = isLongFromAToB ? [[d, a], [b, c]] as const : [[a, b], [c, d]] as const;
  const half = Math.min(a.distanceTo(b), b.distanceTo(c)) / 2;
  const [near, far] = [nearEnd, farEnd].map(([from, to]) => from.clone().lerp(to, 0.5)) as [Vector3, Vector3];
  const along = far.clone().sub(near).normalize().multiplyScalar(half);
  const [nearTop, farTop] = [near.clone().add(along), far.clone().sub(along)];
  const crown = isLongFromAToB ? [nearTop, farTop, farTop, nearTop] : [nearTop, nearTop, farTop, farTop];
  addHippedRoof(kit, { base: corners, crown, eaves, top: eaves + half * pitch, material, ...(eave && { eave }) });
}
