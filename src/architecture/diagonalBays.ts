import { requirePresent } from "../invariant";
import { addPlane, addRoundColumns } from "./curvedBands";
import { addBox, addCurtain, addGlassDoors } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addPlainWall } from "./parapetBlock";
import { facadeFrame, placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type BayMaterials = Readonly<{ wall: FacadeMaterial; frame: FacadeMaterial; glass: FacadeMaterial; sash: FacadeMaterial }>;
export type BayEdge = Readonly<{ foot: number; levels: readonly number[]; isGrounded: boolean; strips?: readonly number[]; glazed?: number }>;
export type DiagonalBays = Readonly<{ outline: readonly PlanPoint[]; edges: readonly (BayEdge | null)[]; look: BayMaterials }>;
export type CornerKind = "tip" | "slot" | "plain";

const OPENING = { tip: 1.9, slot: 2.7, plain: 0 } as const satisfies Record<CornerKind, number>;
const BEAM = { over: 0.1, under: 0.62, front: 0.1, back: -0.3 } as const;
const PIER = { wide: 0.6, front: 0.24, back: -0.35 } as const;
const COLUMN = { radius: 0.42, over: 0.12 } as const;
const STRIP = { high: 1.15, margin: 0.35, front: 0.04, panes: 4, bar: 0.05 } as const;
const BAR = 0.09;
const STRAIGHT = 0.02;

type Vector = readonly [x: number, z: number];
const wayOf = (from: PlanPoint, to: PlanPoint): Vector => {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  return [(to.x - from.x) / long, (to.z - from.z) / long];
};
const isDiagonal = ([x, z]: Vector): boolean => Math.min(Math.abs(x), Math.abs(z)) > 0.3;
const turnOf = (before: Vector, after: Vector): number => before[0] * after[1] - before[1] * after[0];
const cornerAt = (outline: readonly PlanPoint[], index: number): PlanPoint => requirePresent(outline[(index + outline.length) % outline.length], "bay corner");

export function cornerKind(outline: readonly PlanPoint[], index: number): CornerKind {
  const [before, after] = [wayOf(cornerAt(outline, index - 1), cornerAt(outline, index)), wayOf(cornerAt(outline, index), cornerAt(outline, index + 1))];
  const turn = turnOf(before, after);
  if (isDiagonal(before) && isDiagonal(after)) return turn > 0.5 ? "tip" : "plain";
  return turn < -STRAIGHT && (isDiagonal(before) || isDiagonal(after)) ? "slot" : "plain";
}

export function addDiagonalBays(kit: Kit, { outline, edges, look }: DiagonalBays): void {
  edges.forEach((edge, index) => {
    if (edge === null) return;
    const [from, to] = [cornerAt(outline, index), cornerAt(outline, index + 1)];
    const frame = facadeFrame(from, to);
    const isSlanted = isDiagonal(wayOf(from, to));
    const right = isSlanted ? cornerKind(outline, index) : "plain";
    const left = isSlanted ? cornerKind(outline, index + 1) : "plain";
    addEdge(kit, frame, { edge, look, left, right });
  });
  outline.forEach((spot, index) => addPost(kit, { spot, index, outline, edges, look }));
}

type Edge = Readonly<{ edge: BayEdge; look: BayMaterials; left: CornerKind; right: CornerKind }>;

function addEdge(kit: Kit, frame: FacadeFrame, { edge, look, left, right }: Edge): void {
  const { foot, levels, isGrounded, strips = [], glazed } = edge;
  const [base, top] = [requirePresent(levels[0], "lowest level"), requirePresent(levels.at(-1), "highest level")];
  const [from, to] = [OPENING[left], frame.width - OPENING[right]];
  const beam = (bottom: number, head: number): void => addBox(kit, frame, look.frame, { x: frame.width / 2, bottom, top: head, width: frame.width, back: BEAM.back, front: BEAM.front });
  if (isGrounded) beam(foot, base + BEAM.over);
  if (top === base) return;
  levels.slice(1).forEach((level, storey) => {
    const floor = requirePresent(levels[storey], "floor level");
    const room = { bottom: floor + (isGrounded || storey > 0 ? BEAM.over : 0), top: level - BEAM.under };
    beam(room.top, level + BEAM.over);
    if (glazed === storey) return addGlazedStorey(kit, frame, { ...room, look });
    kit.add(look.wall, quadsGeometry([[[from, room.bottom, 0], [to, room.bottom, 0], [to, room.top, 0], [from, room.top, 0]]]), frame.matrix);
    if (from > 0) addPorch(kit, frame, { corner: 0, way: 1, kind: left, ...room, look });
    if (to < frame.width) addPorch(kit, frame, { corner: frame.width, way: -1, kind: right, ...room, look });
    if (strips.includes(storey)) addStrip(kit, frame, { from, to, top: room.top, look });
  });
}

type Room = Readonly<{ bottom: number; top: number; look: BayMaterials }>;
type Porch = Room & Readonly<{ corner: number; way: 1 | -1; kind: CornerKind }>;
function addPorch(kit: Kit, frame: FacadeFrame, { corner, way, kind, bottom, top, look }: Porch): void {
  const wide = OPENING[kind];
  const spotAt = (along: number, out: number): PlanPoint => spotOn(frame, corner + way * along, out);
  const [outer, apex, inner] = [spotAt(0, 0), spotAt(wide / 2, -wide / 2), spotAt(wide, 0)];
  addPane(kit, way === 1 ? facadeFrame(inner, apex) : facadeFrame(apex, inner), { bottom, top, look });
  if (kind === "slot") addPane(kit, way === 1 ? facadeFrame(apex, outer) : facadeFrame(outer, apex), { bottom, top, look });
  addPlane(kit, { outline: [outer, apex, inner], height: top, material: look.frame, facing: "down" });
  addPlane(kit, { outline: [outer, apex, inner], height: bottom, material: look.frame, facing: "up" });
}

function addPane(kit: Kit, frame: FacadeFrame, { bottom, top, look }: Room): void {
  const { width } = frame;
  addBox(kit, frame, look.glass, { x: width / 2, bottom, top, width, back: -0.06, front: 0 });
  for (const x of [BAR / 2, width - BAR / 2]) addBox(kit, frame, look.sash, { x, bottom, top, width: BAR, back: -0.06, front: 0.05 });
  for (const low of [bottom, top - BAR]) addBox(kit, frame, look.sash, { x: width / 2, bottom: low, top: low + BAR, width, back: -0.06, front: 0.05 });
}

function spotOn(frame: FacadeFrame, along: number, out: number): PlanPoint {
  const { elements } = placedIn(frame, along, 0, out);
  return { x: requirePresent(elements[12], "place x"), z: requirePresent(elements[14], "place z") };
}

function addStrip(kit: Kit, frame: FacadeFrame, { from, to, top, look }: Readonly<{ from: number; to: number; top: number; look: BayMaterials }>): void {
  const [left, right, bottom] = [from + STRIP.margin, to - STRIP.margin, top - STRIP.high];
  addBox(kit, frame, look.glass, { x: (left + right) / 2, bottom, top, width: right - left, back: 0, front: STRIP.front });
  for (let bar = 0; bar <= STRIP.panes; bar++) addBox(kit, frame, look.sash, { x: left + ((right - left) * bar) / STRIP.panes, bottom, top, width: STRIP.bar, back: 0, front: STRIP.front + 0.03 });
}

const RECESS = 1.35;
const DOOR_APART = 0.95;
function addGlazedStorey(kit: Kit, frame: FacadeFrame, { bottom, top, look }: Room): void {
  const { width } = frame;
  const back = facadeFrame(spotOn(frame, width - RECESS, -RECESS), spotOn(frame, RECESS, -RECESS));
  addCurtain(kit, back, { left: 0, right: back.width, bottom, top, columns: 6, rows: 1, glass: look.glass, frameMaterial: look.sash });
  for (const x of [back.width / 2 - DOOR_APART, back.width / 2 + DOOR_APART]) addGlassDoors(kit, back, { x, floor: bottom, frameMaterial: look.sash, glass: look.glass });
  addPlainWall(kit, facadeFrame(spotOn(frame, width, 0), spotOn(frame, width - RECESS, -RECESS)), { bottom, top, material: look.wall });
  addPlainWall(kit, facadeFrame(spotOn(frame, RECESS, -RECESS), spotOn(frame, 0, 0)), { bottom, top, material: look.wall });
  const porch = [spotOn(frame, 0, 0), spotOn(frame, RECESS, -RECESS), spotOn(frame, width - RECESS, -RECESS), spotOn(frame, width, 0)];
  addPlane(kit, { outline: porch, height: top, material: look.frame, facing: "down" });
  addPlane(kit, { outline: porch, height: bottom, material: look.frame, facing: "up" });
}

type Post = Readonly<{ spot: PlanPoint; index: number; outline: readonly PlanPoint[]; edges: readonly (BayEdge | null)[]; look: BayMaterials }>;
function addPost(kit: Kit, { spot, index, outline, edges, look }: Post): void {
  const [before, after] = [wayOf(cornerAt(outline, index - 1), spot), wayOf(spot, cornerAt(outline, index + 1))];
  const turn = turnOf(before, after);
  const beside = [edges[(index + edges.length - 1) % edges.length], edges[index]].filter((edge) => edge !== null && edge !== undefined);
  if (beside.length === 0 || Math.abs(turn) < STRAIGHT) return;
  const bottom = Math.min(...beside.map(({ foot, levels, isGrounded }) => (isGrounded ? foot : requirePresent(levels[0], "lowest level"))));
  const top = Math.max(...beside.map(({ levels }) => requirePresent(levels.at(-1), "highest level"))) + COLUMN.over;
  if (turn > 0) {
    addRoundColumns(kit, { spots: [spot], radius: COLUMN.radius, bottom, top, material: look.frame });
    addPlane(kit, { outline: Array.from({ length: 12 }, (_, side) => ({ x: spot.x + COLUMN.radius * Math.cos((side * Math.PI) / 6), z: spot.z + COLUMN.radius * Math.sin((side * Math.PI) / 6) })), height: top, material: look.frame, facing: "up" });
    return;
  }
  const isBeforeFlat = !isDiagonal(before);
  const frame = isBeforeFlat ? facadeFrame(cornerAt(outline, index - 1), spot) : facadeFrame(spot, cornerAt(outline, index + 1));
  const x = isBeforeFlat ? 0 : frame.width;
  addBox(kit, frame, look.frame, { x, bottom, top, width: PIER.wide, back: PIER.back, front: PIER.front });
}
