import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addPlate } from "./foldedPavilion";
import { facadeFrame, placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type CrossGableHall = Readonly<{
  corner: PlanPoint;
  along: PlanPoint;
  length: number;
  width: number;
  crossRidges: number;
  heights: Readonly<{ valley: number; gable: number; ridge: number }>;
  eaveOut: number;
  prow?: number;
  endProw?: number;
  fascia?: FacadeMaterial;
  foot: number;
  sill: number;
  brick: FacadeMaterial;
}>;
export type HallSpot = Readonly<{ along: number; across: number }>;
export type HallSide = "start" | "end" | "near" | "far";
type Corner = readonly [number, number, number];
type Triangle = readonly [HallSpot, HallSpot, HallSpot];

const SLAB = 0.4;
const FASCIA = 0.06;
const WALL_GAP = 0.02;
const GLASS = { back: 0.02, thick: 0.02 } as const;
const BRICK_FRONT = 0.22;
const PIER_FRONT = 0.5;
const FIN = { wide: 0.13, front: 0.45, drop: 0.4 } as const;
const EAVE_BEAM = { wide: 0.3, tall: 0.55, below: 0.2, short: 0.6, spots: [0, 0.3, 0.6] } as const;
const BUTTRESS = { width: 1.5, front: 0.7 } as const;
const BAR = { wide: 0.09, front: 0.16, columns: 1.7, rows: 2.1 } as const;

export function roofHeightAt({ length, width, crossRidges, heights: { valley, gable, ridge } }: CrossGableHall, { along, across }: HallSpot): number {
  const bay = length / crossRidges;
  const nearest = (Math.min(crossRidges - 1, Math.max(0, Math.floor(along / bay))) + 0.5) * bay;
  const fromCross = Math.abs(along - nearest) / (bay / 2);
  const fromLong = Math.abs(across - width / 2) / (width / 2);
  const [lesser, greater] = [Math.min(fromCross, fromLong), Math.max(fromCross, fromLong)];
  return ridge + (gable - ridge) * greater + (valley - gable) * lesser;
}

const acrossOf = ({ x, z }: PlanPoint): PlanPoint => ({ x: z, z: -x });

function planOf({ corner, along }: CrossGableHall, spot: HallSpot): PlanPoint {
  const across = acrossOf(along);
  return { x: corner.x + along.x * spot.along + across.x * spot.across, z: corner.z + along.z * spot.along + across.z * spot.across };
}

export function hallCorners(hall: CrossGableHall): readonly PlanPoint[] {
  const { length, width } = hall;
  return [{ along: 0, across: 0 }, { along: 0, across: width }, { along: length, across: width }, { along: length, across: 0 }].map((spot) => planOf(hall, spot));
}

function roofTriangles({ length, width, crossRidges, eaveOut, prow = 0, endProw = prow }: CrossGableHall): readonly Triangle[] {
  const bay = length / crossRidges;
  return Array.from({ length: crossRidges }, (_, index) => {
    const middle = { along: (index + 0.5) * bay, across: width / 2 };
    const ends = [index === 0 ? -eaveOut : index * bay, index === crossRidges - 1 ? length + eaveOut : (index + 1) * bay];
    return ends.flatMap((along) => [-eaveOut, width + eaveOut].flatMap((across): Triangle[] => {
      const low = { along, across };
      const crossTip = { along: middle.along, across: across + Math.sign(across) * prow };
      const longTip = { along: along < 0 ? along - endProw : along > length ? along + endProw : along, across: width / 2 };
      return [[low, crossTip, middle], [low, middle, longTip]];
    }));
  }).flat();
}

export function addCrossGableRoof(kit: Kit, hall: CrossGableHall): void {
  const at = (spot: HallSpot, lift: number): Corner => {
    const { x, z } = planOf(hall, spot);
    return [x, roofHeightAt(hall, spot) + lift, z];
  };
  const triangles = roofTriangles(hall);
  const layer = (lift: number, isUp: boolean) => triangles.map(([a, b, c]) => facing([at(a, lift), at(b, lift), at(c, lift)], isUp));
  kit.add("darkRoof", quadsGeometry(layer(0, true)));
  kit.add("bronze", quadsGeometry(layer(-SLAB, false)));
  const { length, width, fascia = "precast" } = hall;
  const isRim = ({ along, across }: HallSpot): boolean => along < 0 || along > length || across < 0 || across > width;
  const edges = triangles.flatMap(([a, b, c]) => ([[a, b], [b, c], [c, a]] as const).filter(([from, to]) => isRim(from) && isRim(to)));
  kit.add(fascia, quadsGeometry(edges.map(([from, to]) => [at(from, -SLAB), at(to, -SLAB), at(to, FASCIA), at(from, FASCIA)] as const)));
}

function facing([a, b, c]: readonly [Corner, Corner, Corner], isUp: boolean): readonly [Corner, Corner, Corner, Corner] {
  const looksUp = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0;
  return looksUp === isUp ? [a, b, midway(b, c), c] : [a, c, midway(c, b), b];
}

const midway = (a: Corner, b: Corner): Corner => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

export type GableWall = Readonly<{ frame: FacadeFrame; topAt: (x: number) => number; bends: readonly number[]; peaks: readonly number[] }>;

export function gableWallOf(hall: CrossGableHall, side: HallSide): GableWall {
  const { length, width, crossRidges } = hall;
  const [northWest, northEast, southEast, southWest] = hallCorners(hall) as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  const [from, to] = { start: [northWest, northEast], far: [northEast, southEast], end: [southEast, southWest], near: [southWest, northWest] }[side] as [PlanPoint, PlanPoint];
  const spotAt = (x: number): HallSpot => ({ start: { along: 0, across: width - x }, far: { along: length - x, across: width }, end: { along: length, across: x }, near: { along: x, across: 0 } })[side];
  const isShort = side === "start" || side === "end";
  const count = isShort ? 1 : crossRidges;
  const bay = (isShort ? width : length) / count;
  return {
    frame: facadeFrame(from, to),
    topAt: (x) => roofHeightAt(hall, spotAt(x)) - SLAB - WALL_GAP,
    bends: Array.from({ length: 2 * count + 1 }, (_, index) => (index * bay) / 2),
    peaks: Array.from({ length: count }, (_, index) => (index + 0.5) * bay),
  };
}

export type GableWallLook = Readonly<{ side: HallSide; pierHalf: number | null; mullions?: "bars" | "fins" }>;

export function addGableWall(kit: Kit, hall: CrossGableHall, { side, pierHalf, mullions = "bars" }: GableWallLook): void {
  const wall = gableWallOf(hall, side);
  const { frame, topAt, bends, peaks } = wall;
  const { width } = frame;
  const { foot, sill, brick } = hall;
  addPlate(kit, { ...frame, matrix: placedIn(frame, 0, 0, GLASS.back) }, { material: "curtainGlass", outline: underRoof(wall, { left: 0, right: width, bottom: sill }), depth: GLASS.thick });
  addBox(kit, frame, brick, { x: width / 2, bottom: foot, top: sill, width, back: -0.2, front: BRICK_FRONT });
  if (mullions === "bars") addBox(kit, frame, "precast", { x: width / 2, bottom: sill, top: sill + 0.12, width, back: 0, front: BRICK_FRONT + 0.06 });
  addBars(kit, wall, { sill, mullions });
  addEaveBeams(kit, wall, side === "start" || side === "end" ? { ...hall, prow: hall.endProw ?? hall.prow } : hall);
  for (const peak of pierHalf === null ? [] : peaks) addPier(kit, wall, { left: peak - (pierHalf ?? 0), right: peak + (pierHalf ?? 0), bottom: foot, material: brick });
  for (const valley of mullions === "fins" ? [] : bends.filter((_, index) => index % 2 === 0)) {
    const [left, right] = [Math.max(0, valley - BUTTRESS.width / 2), Math.min(width, valley + BUTTRESS.width / 2)];
    addBox(kit, frame, "precast", { x: (left + right) / 2, bottom: foot, top: Math.min(topAt(left), topAt(right)), width: right - left, back: 0, front: BUTTRESS.front });
  }
}

type PierSpan = Readonly<{ left: number; right: number; bottom: number }>;

export function addPier(kit: Kit, wall: GableWall, { material, front = PIER_FRONT, ...span }: PierSpan & Readonly<{ material: FacadeMaterial; front?: number }>): void {
  addPlate(kit, wall.frame, { material, outline: underRoof(wall, span), depth: front });
}

function underRoof({ topAt, bends }: GableWall, { left, right, bottom }: PierSpan): readonly (readonly [number, number])[] {
  const tops = [right, ...bends.filter((bend) => bend > left && bend < right).toReversed(), left];
  return [[left, bottom], [right, bottom], ...tops.map((x) => [x, topAt(x)] as const)];
}

function addEaveBeams(kit: Kit, { frame, topAt, bends, peaks }: GableWall, { eaveOut, prow = 0 }: CrossGableHall): void {
  if (prow === 0) return;
  const half = (bends[1] ?? 0) - (bends[0] ?? 0);
  for (const peak of peaks) for (const spot of EAVE_BEAM.spots) for (const side of spot === 0 ? [1] : [-1, 1]) {
    const x = peak + side * spot * half;
    const top = Math.min(topAt(x - EAVE_BEAM.wide / 2), topAt(x + EAVE_BEAM.wide / 2)) - EAVE_BEAM.below;
    addBox(kit, frame, "bronze", { x, bottom: top - EAVE_BEAM.tall, top, width: EAVE_BEAM.wide, back: 0, front: eaveOut + prow * (1 - spot) - EAVE_BEAM.short });
  }
}

function addBars(kit: Kit, { frame, topAt, bends }: GableWall, { sill, mullions }: Readonly<{ sill: number; mullions: "bars" | "fins" }>): void {
  const { width } = frame;
  const upright = mullions === "fins" ? FIN : { ...BAR, drop: 0 };
  const columns = Math.round(width / BAR.columns);
  for (let column = 1; column < columns; column++) {
    const x = (column * width) / columns;
    const top = Math.min(topAt(x - upright.wide / 2), topAt(x + upright.wide / 2));
    addBox(kit, frame, "bronze", { x, bottom: sill - upright.drop, top, width: upright.wide, back: 0.04, front: upright.front });
  }
  const highest = Math.max(...bends.map(topAt));
  for (let level = sill + BAR.rows; level < highest; level += BAR.rows) {
    for (const [left, right] of stretchesAbove({ topAt, bends }, level)) addBox(kit, frame, "bronze", { x: (left + right) / 2, bottom: level - BAR.wide / 2, top: level + BAR.wide / 2, width: right - left, back: 0.04, front: BAR.front });
  }
}

function stretchesAbove({ topAt, bends }: Pick<GableWall, "topAt" | "bends">, level: number): readonly (readonly [number, number])[] {
  const clear = level + BAR.wide / 2;
  return bends.slice(1).flatMap((right, index) => {
    const left = requirePresent(bends[index], "wall bend");
    const [atLeft, atRight] = [topAt(left), topAt(right)];
    if (Math.max(atLeft, atRight) <= clear) return [];
    const crossing = left + ((right - left) * (clear - atLeft)) / (atRight - atLeft);
    return [[atLeft < clear ? crossing : left, atRight < clear ? crossing : right] as const];
  });
}

export type DiamondScreen = Readonly<{ left: number; right: number; bottom: number; top: number; columns: number; rows: number; back: number }>;
const DIAMOND = { fill: 1, tall: 1.3, out: 0.2 } as const;

export function addDiamondScreen(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, columns, rows, back }: DiamondScreen): void {
  const [cellWide, cellHigh] = [(right - left) / columns, (top - bottom) / rows];
  addBox(kit, frame, "bronze", { x: (left + right) / 2, bottom, top, width: right - left, back: back - 0.05, front: back });
  const faces = Array.from({ length: columns * rows }, (_, index) => {
    const x = left + ((index % columns) + 0.5) * cellWide;
    const y = bottom + (Math.floor(index / columns) + 0.5) * cellHigh;
    const [wide, high] = [(cellWide / 2) * DIAMOND.fill, (cellHigh / 2) * DIAMOND.tall];
    const tip = [x, y, back + DIAMOND.out] as const;
    const rim = [[x - wide, y, back + 0.03], [x, y - high, back + 0.03], [x + wide, y, back + 0.03], [x, y + high, back + 0.03]] as const;
    return rim.map((from, side) => [from, rim[(side + 1) % rim.length] ?? from, tip, tip] as const);
  }).flat();
  kit.add("goldPanel", quadsGeometry(faces.map(([a, b, tip]) => [a, b, midway(b, tip), tip] as const)), frame.matrix);
  for (const x of [left, right]) addBox(kit, frame, "goldPanel", { x, bottom, top, width: 0.16, back: back - 0.05, front: back + DIAMOND.out });
}
