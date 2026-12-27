import type { Deck } from "../world/bridges";
import type { RailBlock } from "../world/railBlocks";
import { addBox, ringOf } from "./facade";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { boxBetween } from "./parts";
import type { FacadeFrame } from "./parts";
import type { PlanFace } from "./planFace";

export type Storey = Readonly<{ floor: number; ceiling: number }>;
type Slab = Readonly<{ level: number; thick: number; material: FacadeMaterial }>;
export type LampField = Readonly<{ ceiling: number; pitch: readonly [x: number, z: number]; size: readonly [x: number, z: number]; margin: number; material: FacadeMaterial }>;
export type DoorScreen = Readonly<{ left: number; right: number; floor: number; top: number; doors: readonly number[]; glass: FacadeMaterial; bar: FacadeMaterial }>;

const LEAF = { wide: 0.92, high: 2.15, thick: 0.05, stile: 0.09 } as const;
const BAR = 0.08;
const LAMP_THICK = 0.04;
const LEAST = 0.05;
const NEAR = 0.001;
export const DOOR_WIDE = 2 * LEAF.wide;

const isBigEnough = ({ x, z }: Plot): boolean => x[1] - x[0] > LEAST && z[1] - z[0] > LEAST;

export function cutOut(plots: readonly Plot[], hole: Plot): readonly Plot[] {
  return plots.flatMap((plot) => {
    const { x, z } = plot;
    const [west, east] = [Math.max(x[0], hole.x[0]), Math.min(x[1], hole.x[1])];
    const [north, south] = [Math.max(z[0], hole.z[0]), Math.min(z[1], hole.z[1])];
    if (east <= west || south <= north) return [plot];
    const around: readonly Plot[] = [{ x, z: [z[0], north] }, { x, z: [south, z[1]] }, { x: [x[0], west], z: [north, south] }, { x: [east, x[1]], z: [north, south] }];
    return around.filter(isBigEnough);
  });
}

export type WallLine = Readonly<{ face: PlanFace; from: number; to: number }>;

const linesOf = (spans: readonly (readonly [number, number])[]): readonly number[] => [...new Set(spans.flat())].toSorted((one, other) => one - other);
const stepsOf = (lines: readonly number[]): readonly (readonly [number, number])[] => lines.slice(1).map((end, index) => [lines[index] ?? end, end]);

function joined(lines: readonly WallLine[]): readonly WallLine[] {
  return lines.reduce<readonly WallLine[]>((all, line) => {
    const last = all.at(-1);
    if (last === undefined || last.face.side !== line.face.side || last.face.at !== line.face.at || last.to !== line.from) return [...all, line];
    return [...all.slice(0, -1), { ...last, to: line.to }];
  }, []);
}

export function wallLines(halls: readonly Plot[]): readonly WallLine[] {
  const [xs, zs] = [linesOf(halls.map(({ x }) => x)), linesOf(halls.map(({ z }) => z))];
  const isInside = (x: number, z: number): boolean => halls.some((hall) => x > hall.x[0] && x < hall.x[1] && z > hall.z[0] && z < hall.z[1]);
  const facing = (at: number, [from, to]: readonly [number, number], { low, high }: Readonly<{ low: "north" | "west"; high: "south" | "east" }>): readonly WallLine[] => {
    const middle = (from + to) / 2;
    const [before, behind] = low === "west" ? [isInside(at - NEAR, middle), isInside(at + NEAR, middle)] : [isInside(middle, at - NEAR), isInside(middle, at + NEAR)];
    return before === behind ? [] : [{ face: { side: before ? low : high, at }, from, to }];
  };
  return joined([
    ...xs.flatMap((at) => stepsOf(zs).flatMap((step) => facing(at, step, { low: "west", high: "east" }))),
    ...zs.flatMap((at) => stepsOf(xs).flatMap((step) => facing(at, step, { low: "north", high: "south" }))),
  ]);
}

export function addSlabs(kit: Kit, plots: readonly Plot[], { level, thick, material }: Slab): void {
  for (const { x, z } of plots) kit.add(material, boxBetween([x[0], level - thick, z[0]], [x[1], level, z[1]]));
}

export function floorDecks(plots: readonly Plot[], level: number): readonly Deck[] {
  return plots.map(({ x, z }): Deck => {
    const middle = (z[0] + z[1]) / 2;
    return { kind: "path", isFloor: true, width: z[1] - z[0], edges: { left: "none", right: "none" }, points: [{ x: x[0], y: level, z: middle }, { x: x[1], y: level, z: middle }] };
  });
}

export const roomRails = (plots: readonly Plot[], level: number): readonly RailBlock[] => plots.map((plot) => ({ ring: ringOf(plot), level }));

export function addWalls(kit: Kit, plots: readonly Plot[], { floor, ceiling, material }: Storey & Readonly<{ material: FacadeMaterial }>): void {
  for (const { x, z } of plots) kit.add(material, boxBetween([x[0], floor, z[0]], [x[1], ceiling, z[1]]));
}

export function lampSpots({ x, z }: Plot, { pitch, margin }: Pick<LampField, "pitch" | "margin">): readonly (readonly [number, number])[] {
  const along = ([from, to]: readonly [number, number], step: number): readonly number[] => {
    const count = Math.floor((to - from - 2 * margin) / step) + 1;
    return Array.from({ length: Math.max(0, count) }, (_, index) => (from + to) / 2 + (index - (count - 1) / 2) * step);
  };
  return along(x, pitch[0]).flatMap((atX) => along(z, pitch[1]).map((atZ) => [atX, atZ] as const));
}

export function addLamps(kit: Kit, plot: Plot, field: LampField): void {
  const { ceiling, size, material } = field;
  for (const [x, z] of lampSpots(plot, field)) kit.add(material, boxBetween([x - size[0] / 2, ceiling - LAMP_THICK, z - size[1] / 2], [x + size[0] / 2, ceiling + LAMP_THICK, z + size[1] / 2]));
}

export function addDoorScreen(kit: Kit, frame: FacadeFrame, { left, right, floor, top, doors, glass, bar }: DoorScreen): void {
  const head = floor + LEAF.high;
  const edges = [left, ...[...doors].sort((one, other) => one - other).flatMap((x) => [x - LEAF.wide, x + LEAF.wide]), right];
  for (let index = 0; index < edges.length; index += 2) {
    const [from = left, to = right] = [edges[index], edges[index + 1]];
    if (to - from > LEAST) addBox(kit, frame, glass, { x: (from + to) / 2, bottom: floor, top: head, width: to - from, back: 0, front: 0.03 });
  }
  if (top - head > LEAST) addBox(kit, frame, glass, { x: (left + right) / 2, bottom: head, top, width: right - left, back: 0, front: 0.03 });
  for (const x of edges) addBox(kit, frame, bar, { x, bottom: floor, top, width: BAR, back: -0.05, front: 0.09 });
  for (const level of [head, top]) addBox(kit, frame, bar, { x: (left + right) / 2, bottom: level - BAR / 2, top: level + BAR / 2, width: right - left, back: -0.05, front: 0.09 });
  for (const x of doors) for (const side of [-1, 1]) addOpenLeaf(kit, frame, { hinge: x + side * (LEAF.wide - LEAF.thick), floor, glass, bar });
}

function addOpenLeaf(kit: Kit, frame: FacadeFrame, { hinge, floor, glass, bar }: Readonly<{ hinge: number; floor: number }> & Pick<DoorScreen, "glass" | "bar">): void {
  const { wide, high, thick, stile } = LEAF;
  const at = { x: hinge, width: thick } as const;
  addBox(kit, frame, glass, { ...at, width: 0.02, bottom: floor + stile, top: floor + high - stile, back: -wide + stile, front: -stile });
  for (const back of [-wide, -stile]) addBox(kit, frame, bar, { ...at, bottom: floor + 0.02, top: floor + high - 0.02, back, front: back + stile });
  for (const bottom of [0.02, 1, high - stile]) addBox(kit, frame, bar, { ...at, bottom: floor + bottom, top: floor + bottom + stile, back: -wide + stile, front: -stile });
}
