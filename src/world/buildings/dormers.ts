import { windowUv } from "../../architecture/windowRooms";
import type { Building } from "../mapPackage";
import { shaded, tintOf } from "./meshWriter";
import type { Spot, Tint, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import type { RoofRect } from "./roofRects";

export type DormerLook = Readonly<{ count: number; width: number; height: number }>;
type Dormer = Readonly<{ left: number; right: number; face: number; foot: number; eave: number; ridge: number; eaveBack: number; back: number }>;
type DormerSite = Readonly<{ rect: RoofRect; eaves: number; rise: number; dormers: DormerLook }>;

const ROOF_THICKNESS = 0.16;
const LONG_ROW = 5;
const SAME_WIDTH = 0.35;
const SET_BACK = 0.55;
const PITCH = 0.95;
const LEAST_GAP = 0.5;
const LOWEST = 0.15;
const LOWEST_WITH_WINDOW = 0.9;
const OVERHANG = 0.18;
const WINDOW = { side: 0.24, below: 0.16, above: 0.1, widest: 1.1, out: 0.03 } as const;
const GLASS: Tint = tintOf("#26313a");

export function planDormers({ rect, eaves, rise, dormers: { count, width, height } }: DormerSite): Dormer[] {
  const spacing = rect.length / count;
  const slope = rise / (rect.width / 2);
  const face = rect.width / 2 - SET_BACK;
  const foot = eaves + SET_BACK * slope;
  const gable = (width / 2) * PITCH;
  const eave = foot + Math.min(height, eaves + rise - foot - gable);
  const ridge = eave + gable;
  const reach = (level: number): number => face - (level - foot) / slope;
  if (spacing < width + LEAST_GAP || eave - foot < LOWEST) return [];
  return Array.from({ length: count }, (_, index) => {
    const middle = -rect.length / 2 + spacing * (index + 0.5);
    return { left: middle - width / 2, right: middle + width / 2, face, foot, eave, ridge, eaveBack: reach(eave), back: reach(ridge) };
  });
}

export function slopeToward({ rect, isHipped, street }: Readonly<{ rect: RoofRect; isHipped: boolean; street: Building["street"] }>): RoofRect {
  const { x, z, alongX, alongZ, length, width } = rect;
  if (!isHipped || street === null || length <= width) return rect;
  const [along, across] = [(street[0] - x) * alongX + (street[1] - z) * alongZ, (street[1] - z) * alongX - (street[0] - x) * alongZ];
  if (Math.abs(along) <= Math.abs(across)) return rect;
  const shift = (Math.sign(along) * (length - width)) / 2;
  return { ...rect, x: x + alongX * shift, z: z + alongZ * shift, alongX: -alongZ, alongZ: alongX, length: width, width };
}

type DormeredMass = Readonly<{ building: Pick<Building, "roofForm" | "street">; roof: readonly Readonly<{ rect: RoofRect; rise: number; isGable?: boolean }>[] }>;
type DormerRow = Omit<DormerSite, "eaves"> & Readonly<{ street: Building["street"] }>;

export function dormerRows({ building: { roofForm, street }, roof }: DormeredMass, dormers: DormerLook | undefined): DormerRow[] {
  const [main, ...others] = roof;
  if (main === undefined || dormers === undefined) return [];
  const first = { rect: slopeToward({ rect: main.rect, isHipped: roofForm?.isHipped === true, street }), rise: main.rise, dormers, street };
  if (dormers.count < LONG_ROW) return [first];
  const isRange = ({ rect, isGable }: (typeof others)[number]): boolean => isGable !== true && Math.abs(rect.width / main.rect.width - 1) < SAME_WIDTH && rect.length > main.rect.length / 3;
  return [first, ...others.filter(isRange).map(({ rect, rise }) => ({ rect, rise, dormers: { ...dormers, count: Math.max(1, Math.round((dormers.count * rect.length) / main.rect.length)) }, street: outwardFrom(roof.map((part) => part.rect), rect) }))];
}

function outwardFrom(rects: readonly RoofRect[], { x, z }: RoofRect): [number, number] {
  const middle = (pick: (rect: RoofRect) => number): number => rects.reduce((sum, rect) => sum + pick(rect), 0) / rects.length;
  return [2 * x - middle((rect) => rect.x), 2 * z - middle((rect) => rect.z)];
}

const facingOf = ({ x, z, alongX, alongZ }: RoofRect, street: Building["street"]): number =>
  street === null || (street[0] - x) * -alongZ + (street[1] - z) * alongX >= 0 ? 1 : -1;

export function writeDormers(writers: Writers, site: DormerSite, { recipe, tint, street }: Readonly<{ recipe: Recipe; tint: Tint; street: Building["street"] }>): void {
  const { rect } = site;
  const facing = facingOf(rect, street);
  const at = (along: number, across: number, y: number): Spot => {
    const [run, out] = [along * facing, across * facing];
    return [rect.x + rect.alongX * run - rect.alongZ * out, y, rect.z + rect.alongZ * run + rect.alongX * out];
  };
  for (const dormer of planDormers(site)) writeDormer(writers, dormer, { at, recipe, tint });
}

type Drawing = Readonly<{ at: (along: number, across: number, y: number) => Spot; recipe: Recipe; tint: Tint }>;

function writeDormer(writers: Writers, { left, right, face, foot, eave, ridge, eaveBack, back }: Dormer, { at, recipe, tint }: Drawing): void {
  const middle = (left + right) / 2;
  const [wall, trim] = [writers[recipe.wall], tintOf(recipe.trim)];
  const wallTint = tintOf(recipe.tint);
  const uv = [left, foot, right, eave] as const;
  wall.quad([at(left, face, foot), at(right, face, foot), at(right, face, eave), at(left, face, eave)], wallTint, uv);
  wall.quad([at(left, face, eave), at(right, face, eave), at(middle, face, ridge), at(middle, face, ridge)], wallTint, [[left, eave], [right, eave], [middle, ridge], [middle, ridge]]);
  wall.quad([at(left, face, foot), at(left, face, eave), at(left, eaveBack, eave), at(left, eaveBack, eave)], wallTint, [[face, foot], [face, eave], [eaveBack, eave], [eaveBack, eave]]);
  wall.quad([at(right, face, foot), at(right, eaveBack, eave), at(right, eaveBack, eave), at(right, face, eave)], wallTint, [[face, foot], [eaveBack, eave], [eaveBack, eave], [face, eave]]);
  const out = face + OVERHANG;
  for (const side of [-1, 1]) {
    const edge = side === 1 ? right + OVERHANG : left - OVERHANG;
    const low = eave - OVERHANG * PITCH;
    const slab = (lift: number): [Spot, Spot, Spot, Spot] => [at(middle, out, ridge + lift), at(middle, back, ridge + lift), at(edge, eaveBack, low + lift), at(edge, out, low + lift)];
    const [top, below] = [slab(ROOF_THICKNESS), slab(0)];
    writers.shingle.quad(side === 1 ? [top[0], top[3], top[2], top[1]] : top, shaded(tint, 0.94), side === 1 ? [[out, 1], [out, 0], [eaveBack, 0], [back, 1]] : [[out, 1], [back, 1], [eaveBack, 0], [out, 0]]);
    writers.paint.quad(side === 1 ? below : [below[0], below[3], below[2], below[1]], shaded(trim, 0.8));
    const board = [below[0], below[3], top[3], top[0]] as const;
    writers.paint.quad(side === 1 ? [...board] : [board[3], board[2], board[1], board[0]], trim);
  }
  if (eave - foot >= LOWEST_WITH_WINDOW) writeDormerWindow(writers, { left, right, face, foot, eave }, { at, recipe, tint });
}

function writeDormerWindow(writers: Writers, { left, right, face, foot, eave }: Pick<Dormer, "left" | "right" | "face" | "foot" | "eave">, { at, recipe }: Drawing): void {
  const middle = (left + right) / 2;
  const half = Math.min(WINDOW.widest, right - left - 2 * WINDOW.side) / 2;
  const [low, high] = [foot + WINDOW.below, eave - WINDOW.above];
  const pane = (grow: number, out: number): [Spot, Spot, Spot, Spot] =>
    [at(middle - half - grow, face + out, low - grow), at(middle + half + grow, face + out, low - grow), at(middle + half + grow, face + out, high + grow), at(middle - half - grow, face + out, high + grow)];
  writers.paint.quad(pane(0.09, WINDOW.out), tintOf(recipe.trim));
  writers.glass.quad(pane(0, 2 * WINDOW.out), GLASS, windowUv(at(middle, face, high)));
  const [bar, sash] = [0.025, (low + high) / 2];
  writers.paint.quad([at(middle - half, face + 3 * WINDOW.out, sash - bar), at(middle + half, face + 3 * WINDOW.out, sash - bar), at(middle + half, face + 3 * WINDOW.out, sash + bar), at(middle - half, face + 3 * WINDOW.out, sash + bar)], tintOf(recipe.trim));
}
