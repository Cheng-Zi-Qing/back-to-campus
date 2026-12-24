import type { Building } from "../mapPackage";
import { shaded, tintOf, writeBox } from "./meshWriter";
import type { Corners, Frame, Spot, Tint, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import type { RoofRect } from "./roofRects";
import { writeSashes } from "./sash";

const EAVE_OUT = 0.45;
const GABLE_OUT = 0.3;
const THICKNESS = 0.16;
const TALLEST_RISE = 6;
const GABLE_NEAR = 0.4;
const GABLE_LAP = 0.25;
const GABLE_SILL = 0.12;
const CLOSED_EAVE = 0.05;

export type RoofSpec = Readonly<{ rect: RoofRect; others: readonly RoofRect[]; eaves: number; rise: number; isHipped: boolean; overhang?: number; tint: Tint; recipe: Recipe }>;

const BURIED_PROBE = 0.6;

export const isBuriedEnd = (rect: RoofRect, facing: number, others: readonly RoofRect[]): boolean => roofOver(rect, facing, others) !== undefined;

function roofOver(rect: RoofRect, facing: number, others: readonly RoofRect[]): RoofRect | undefined {
  const along = (rect.length / 2 - BURIED_PROBE) * facing;
  const [spotX, spotZ] = [rect.x + rect.alongX * along, rect.z + rect.alongZ * along];
  return others.find(({ x, z, alongX, alongZ, length, width }) => {
    const [dx, dz] = [spotX - x, spotZ - z];
    return width > rect.width && Math.abs(dx * alongX + dz * alongZ) < length / 2 && Math.abs(dz * alongX - dx * alongZ) < width / 2;
  });
}

export const riseOf = ({ width }: RoofRect, { pitch }: Recipe): number => Math.min(TALLEST_RISE, (width / 2) * pitch);

export function alongRidge(rect: RoofRect, [ridgeX, ridgeZ]: readonly [number, number]): RoofRect {
  const { alongX, alongZ, length, width } = rect;
  const isCrosswise = Math.abs(ridgeX * alongX + ridgeZ * alongZ) < Math.SQRT1_2;
  return isCrosswise ? { ...rect, alongX: -alongZ, alongZ: alongX, length: width, width: length } : rect;
}

type RoofedMass = Readonly<{ roof: readonly Readonly<{ rect: RoofRect; rise: number; isGable?: boolean }>[]; top: number; building: Pick<Building, "roofForm" | "look"> }>;

export function roofShapes({ roof, top, building }: RoofedMass): RoofShape[] {
  const rects = roof.filter(({ isGable }) => isGable !== true).map(({ rect }) => rect);
  const isHipped = building.roofForm?.isHipped === true;
  const overhang = building.look?.roofShape?.overhang;
  return roof.map(({ rect, rise, isGable }) => ({ rect, rise, eaves: top, ...(overhang === undefined ? {} : { overhang }), isHipped: isHipped && isGable !== true, others: isGable === true ? [] : rects.filter((other) => other !== rect) }));
}

type EndKind = "buried" | "gable" | "hip";
const OVERHANG: Readonly<Record<EndKind, number>> = { buried: -GABLE_OUT, gable: GABLE_OUT, hip: EAVE_OUT };
const overhangOf = (kind: EndKind, seen: number | undefined): number => (seen === undefined || kind === "buried" ? OVERHANG[kind] : seen);

type RoofShape = Pick<RoofSpec, "rect" | "others" | "eaves" | "rise" | "isHipped" | "overhang">;
type RoofPlanes = Readonly<{ kindOf: (facing: number) => EndKind; eaveAt: (facing: number) => number; ridgeAt: (facing: number) => number; slope: number; side: number; low: number; peak: number }>;

function planesOf({ rect, others, eaves, rise, isHipped, overhang }: RoofShape): RoofPlanes {
  const { x, z, alongX, alongZ, length, width } = rect;
  const slope = rise / (width / 2);
  const kindOf = (facing: number): EndKind => (isBuriedEnd(rect, facing, others) ? "buried" : isHipped ? "hip" : "gable");
  const eaveAt = (facing: number): number => {
    const cover = roofOver(rect, facing, others);
    const outermost = length / 2 + overhangOf(kindOf(facing), overhang);
    return (cover === undefined ? outermost : Math.min(outermost, ((cover.x - x) * alongX + (cover.z - z) * alongZ) * facing)) * facing;
  };
  const ridgeAt = (facing: number): number => (kindOf(facing) === "hip" ? Math.max(0, length / 2 - width / 2) * facing : eaveAt(facing));
  const out = overhang ?? EAVE_OUT;
  return { kindOf, eaveAt, ridgeAt, slope, side: width / 2 + out, low: eaves - out * slope, peak: eaves + rise };
}

export type RoofAbove = Readonly<{ height: number; isGableEnd: boolean }>;

export function roofAbove(shape: RoofShape, x: number, z: number): RoofAbove | null {
  const { rect } = shape;
  const { kindOf, eaveAt, ridgeAt, slope, side, low, peak } = planesOf(shape);
  const [dx, dz] = [x - rect.x, z - rect.z];
  const [along, across] = [dx * rect.alongX + dz * rect.alongZ, Math.abs(dz * rect.alongX - dx * rect.alongZ)];
  const facing = along < 0 ? -1 : 1;
  const [reach, eave, ridge] = [Math.abs(along), Math.abs(eaveAt(facing)), Math.abs(ridgeAt(facing))];
  if (across > side || reach > eave) return null;
  const main = peak - across * slope;
  const height = kindOf(facing) === "hip" && reach > ridge ? Math.min(main, peak - ((reach - ridge) / (eave - ridge)) * (peak - low)) : main;
  return { height, isGableEnd: kindOf(facing) === "gable" && Math.abs(reach - rect.length / 2) < GABLE_NEAR };
}

export function writePitchedRoof(writers: Writers, spec: RoofSpec): void {
  const { rect, eaves, tint, recipe } = spec;
  const { x, z, alongX, alongZ, length, width } = rect;
  const at = (along: number, across: number, y: number): Spot => [x + alongX * along - alongZ * across, y, z + alongZ * along + alongX * across];
  const { kindOf, eaveAt, ridgeAt, slope, side, low, peak } = planesOf(spec);
  const slant = Math.hypot(side, side * slope);
  const trim = tintOf(recipe.trim);
  for (const facing of [1, -1]) {
    const [near, far, edge] = [-facing, facing, side * facing];
    const slab = (lift: number): Corners => [at(ridgeAt(far), 0, peak + lift), at(ridgeAt(near), 0, peak + lift), at(eaveAt(near), edge, low + lift), at(eaveAt(far), edge, low + lift)];
    writers.shingle.quad(slab(THICKNESS), shaded(tint, facing === 1 ? 1 : 0.96), [[ridgeAt(far), slant], [ridgeAt(near), slant], [eaveAt(near), 0], [eaveAt(far), 0]]);
    writers.paint.quad([at(eaveAt(near), edge, low), at(eaveAt(near), edge, low + THICKNESS), at(eaveAt(far), edge, low + THICKNESS), at(eaveAt(far), edge, low)], trim);
    writers.paint.quad([...slab(0)].reverse() as unknown as Corners, shaded(trim, 0.8));
    const kind = kindOf(facing);
    if (kind === "hip") writeHipEnd(writers, { at, facing, eave: eaveAt(facing), ridge: ridgeAt(facing), side, low, peak, tint, trim });
    if (kind !== "gable") continue;
    writeGableEnd(writers, { at, facing, end: length / 2 + overhangOf("gable", spec.overhang), side, low, top: peak, trim });
    const wallEnd = (length / 2) * facing;
    const wall = [at(wallEnd, (width / 2) * facing, eaves), at(wallEnd, (-width / 2) * facing, eaves), at(wallEnd, 0, peak), at(wallEnd, 0, peak)] as const;
    const skirt = [at(wallEnd, (width / 2) * facing, eaves - GABLE_LAP), at(wallEnd, (-width / 2) * facing, eaves - GABLE_LAP), at(wallEnd, (-width / 2) * facing, eaves), at(wallEnd, (width / 2) * facing, eaves)] as const;
    const face = recipe.gableEnd ?? recipe;
    writers[recipe.wall].quad(skirt, tintOf(recipe.tint), [width / 2, eaves - GABLE_LAP, -width / 2, eaves]);
    writers[face.wall].quad([wall[1], wall[0], wall[2], wall[3]].reverse() as [Spot, Spot, Spot, Spot], tintOf(face.tint), [width / 2, peak, 0, eaves]);
    if (recipe.gableEnd !== undefined) writeGableWindows(writers, { at: (along, y, out) => at(wallEnd + out * facing, -along * facing, y) }, { ...spec, look: recipe.gableEnd, trim });
  }
}

type GableWindows = Pick<RoofSpec, "eaves" | "rise" | "overhang" | "rect"> & Readonly<{ look: NonNullable<Recipe["gableEnd"]>; trim: Tint }>;

function writeGableWindows(writers: Writers, frame: Frame, { eaves, rise, overhang = EAVE_OUT, rect, look: { windows, isClosed }, trim }: GableWindows): void {
  const bottom = eaves + rise * GABLE_SILL + (isClosed === true ? CLOSED_EAVE : 0);
  writeSashes(writers, frame, { middle: 0, width: windows.width, bottom, top: bottom + windows.height, out: 0, count: windows.count, trim });
  if (isClosed !== true) return;
  const reach = rect.width / 2 + overhang;
  writeBox(writers.paint, frame, { left: -reach, right: reach, bottom: eaves - overhang * (rise / (rect.width / 2)), top: eaves + CLOSED_EAVE, back: 0, front: overhang }, trim);
}

type HipEnd = Readonly<{ at: (along: number, across: number, y: number) => Spot; facing: number; eave: number; ridge: number; side: number; low: number; peak: number; tint: Tint; trim: Tint }>;

function writeHipEnd(writers: Writers, { at, facing, eave, ridge, side, low, peak, tint, trim }: HipEnd): void {
  const slab = (lift: number): Corners => [at(ridge, 0, peak + lift), at(ridge, 0, peak + lift), at(eave, side * facing, low + lift), at(eave, -side * facing, low + lift)];
  const slant = Math.hypot(eave - ridge, peak - low);
  writers.shingle.quad(slab(THICKNESS), shaded(tint, 0.98), [[0, slant], [0, slant], [side, 0], [-side, 0]]);
  writers.paint.quad([at(eave, side * facing, low), at(eave, side * facing, low + THICKNESS), at(eave, -side * facing, low + THICKNESS), at(eave, -side * facing, low)], trim);
  writers.paint.quad([...slab(0)].reverse() as unknown as Corners, shaded(trim, 0.8));
}

type GableEnd = Readonly<{ at: (along: number, across: number, y: number) => Spot; facing: number; end: number; side: number; low: number; top: number; trim: Tint }>;

function writeGableEnd(writers: Writers, { at, facing, end, side, low, top, trim }: GableEnd): void {
  const along = end * facing;
  for (const half of [1, -1]) {
    const across = side * half;
    const board = [at(along, across, low), at(along, 0, top), at(along, 0, top + THICKNESS), at(along, across, low + THICKNESS)] as [Spot, Spot, Spot, Spot];
    writers.paint.quad(facing * half > 0 ? board : (board.reverse() as [Spot, Spot, Spot, Spot]), trim);
  }
}
