import { BoxGeometry, Matrix4, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { withGrime } from "./grime";
import { turned } from "./parts";

export type RunPoint = Readonly<{ x: number; y: number; z: number }>;
export type StoneCut = "whole";
export type AddStone = (geometry: BufferGeometry, placement: Matrix4, cut?: StoneCut) => void;
type Add = AddStone;
export type SlopedBar = Readonly<{ from: RunPoint; to: RunPoint; bottom: number; top: number; thickness: number }>;
export type BalustradeRun = Readonly<{ from: RunPoint; to: RunPoint; pedestals: "both" | "start" | "none" }>;

export const BALUSTRADE = { height: 1, plinth: 0.14, rail: 0.17, spacing: 0.37, pedestalWidth: 0.78, pedestalDepth: 0.58 } as const;
const GRIMY = { underCap: 0.85, cap: 0.3, frameTop: 0.45, mouldingTop: 1, mouldingSide: 0.75, mouldingFoot: 0.35, field: 0.3 } as const;
const SQUARE = { side: 0.2, base: 0.05, cap: 0.045 } as const;
const PANEL = { border: 0.105, recess: 0.055, step: 0.03 } as const;
const CAP_STEPS = [{ out: 0.02, high: 0.05 }, { out: 0.06, high: 0.06 }, { out: 0.09, high: 0.07 }] as const;
export const RAIL_STEPS = [{ half: 0.13, high: 0.05 }, { half: 0.17, high: 0.05 }, { half: 0.21, high: 0.07 }] as const;
const SHAFT = BALUSTRADE.height - BALUSTRADE.plinth - BALUSTRADE.rail - SQUARE.base - SQUARE.cap;
const BELLY = [[0.085, 0], [0.088, 0.03], [0.075, 0.055], [0.058, 0.08], [0.062, 0.1], [0.085, 0.15], [0.103, 0.21], [0.11, 0.27], [0.107, 0.33], [0.094, 0.4], [0.076, 0.47], [0.06, 0.55], [0.052, 0.64], [0.05, 0.74], [0.055, 0.8], [0.072, 0.83], [0.072, 0.87], [0.058, 0.9], [0.07, 0.95], [0.085, 1]] as const;
const BALUSTER = turned(BELLY.map(([radius, share]) => [radius, share * SHAFT] as const), 14);

export function addSlopedBar(add: Add, { from, to, bottom, top, thickness }: SlopedBar): void {
  const along = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
  const flat = Math.hypot(along.x, along.z) || 1;
  const across = new Vector3(-along.z / flat, 0, along.x / flat).multiplyScalar(-thickness);
  const middle = new Vector3((from.x + to.x) / 2, (from.y + to.y + bottom + top) / 2, (from.z + to.z) / 2);
  const shear = new Matrix4().makeBasis(along, new Vector3(0, top - bottom, 0), across.negate()).setPosition(middle);
  add(new BoxGeometry(1, 1, 1), shear);
}

export type BalusterRow = Readonly<{ isEngaged: boolean }>;

export function balusterSpots(path: readonly RunPoint[], { isEngaged }: BalusterRow = { isEngaged: false }): RunPoint[] {
  const legs = path.slice(1).map((to, index) => {
    const from = path[index] ?? to;
    return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z) };
  });
  const free = legs.reduce((sum, { length }) => sum + length, 0) - BALUSTRADE.pedestalWidth;
  if (isEngaged) {
    const gaps = Math.max(1, Math.round(free / BALUSTRADE.spacing));
    return Array.from({ length: gaps + 1 }, (_, index) => pointAlong(legs, BALUSTRADE.pedestalWidth / 2 + (index * free) / gaps));
  }
  const count = Math.floor(free / BALUSTRADE.spacing + 0.35);
  return Array.from({ length: Math.max(0, count) }, (_, index) => pointAlong(legs, BALUSTRADE.pedestalWidth / 2 + ((index + 0.5) * free) / count));
}

type Leg = Readonly<{ from: RunPoint; to: RunPoint; length: number }>;

function pointAlong([leg, ...rest]: readonly Leg[], distance: number): RunPoint {
  if (leg === undefined) return { x: 0, y: 0, z: 0 };
  if (distance > leg.length && rest.length > 0) return pointAlong(rest, distance - leg.length);
  const share = distance / leg.length;
  const between = (axis: "x" | "y" | "z"): number => leg.from[axis] + (leg.to[axis] - leg.from[axis]) * share;
  return { x: between("x"), y: between("y"), z: between("z") };
}

export function addBalusters(add: Add, path: readonly RunPoint[], row?: BalusterRow): void {
  const [first, last] = [path[0], path.at(-1)];
  if (first === undefined || last === undefined) return;
  const turn = -Math.atan2(last.z - first.z, last.x - first.x);
  for (const { x, y, z } of balusterSpots(path, row)) {
    const at = (above: number): Matrix4 => new Matrix4().makeRotationY(turn).setPosition(x, y + BALUSTRADE.plinth + above, z);
    add(new BoxGeometry(SQUARE.side, SQUARE.base, SQUARE.side), at(SQUARE.base / 2), "whole");
    add(BALUSTER, at(SQUARE.base), "whole");
    add(new BoxGeometry(SQUARE.side, SQUARE.cap, SQUARE.side), at(SQUARE.base + SHAFT + SQUARE.cap / 2), "whole");
  }
}

export function addPedestal(add: Add, { x, y, z }: RunPoint, turn: number): void {
  const { height, plinth, pedestalWidth: wide, pedestalDepth: deep } = BALUSTRADE;
  const place = new Matrix4().makeRotationY(turn).setPosition(x, y, z);
  const box = ([w, h, d]: Size, [cx, cy, cz]: Size, [atFoot, atTop]: readonly [number, number] = [0, 0]): void =>
    add(withGrime(new BoxGeometry(w, h, d), (_, level) => (level > 0 ? atTop : atFoot)), place.clone().multiply(new Matrix4().makeTranslation(cx, cy, cz)), "whole");
  const capHeight = CAP_STEPS.reduce((sum, { high }) => sum + high, 0);
  const [bottom, top] = [plinth, height - capHeight];
  const middle = (bottom + top) / 2;
  box([wide + 0.06, plinth + 0.02, deep + 0.06], [0, plinth / 2 - 0.01, 0]);
  box([wide, top - bottom, deep - 2 * PANEL.recess], [0, middle, 0], [0, GRIMY.field]);
  for (const side of [1, -1]) {
    const face = side * (deep / 2 - PANEL.recess / 2);
    const inner = side * (deep / 2 - PANEL.recess + PANEL.step / 4);
    for (const edge of [1, -1]) {
      box([wide, PANEL.border, PANEL.recess], [0, edge > 0 ? top - PANEL.border / 2 : bottom + PANEL.border / 2, face], edge > 0 ? [0.1, GRIMY.frameTop] : [0, 0]);
      box([PANEL.border, top - bottom - 2 * PANEL.border, PANEL.recess], [edge * (wide - PANEL.border) / 2, middle, face], [0, 0.2]);
      box([wide - 2 * PANEL.border, PANEL.step, PANEL.step], [0, middle + edge * ((top - bottom) / 2 - PANEL.border - PANEL.step / 2), inner], edge > 0 ? [GRIMY.mouldingTop, GRIMY.mouldingTop] : [GRIMY.mouldingFoot, GRIMY.mouldingFoot]);
      box([PANEL.step, top - bottom - 2 * PANEL.border, PANEL.step], [edge * (wide / 2 - PANEL.border - PANEL.step / 2), middle, inner], [GRIMY.mouldingFoot, GRIMY.mouldingSide]);
    }
  }
  CAP_STEPS.reduce((level, { out, high }, index) => {
    box([wide + 2 * out, high, deep + 2 * out], [0, level + high / 2, 0], index === CAP_STEPS.length - 1 ? [GRIMY.cap, 0] : [GRIMY.underCap, GRIMY.underCap]);
    return level + high;
  }, top);
}

export const railGrime = (above: number): number => (above > BALUSTRADE.height - 0.02 ? 0 : above > BALUSTRADE.height - 0.09 ? GRIMY.cap : GRIMY.underCap);

type Size = readonly [number, number, number];

export function addBalustradeRun(add: Add, { from, to, pedestals }: BalustradeRun): void {
  const { height, plinth, rail } = BALUSTRADE;
  addSlopedBar(add, { from, to, bottom: 0, top: plinth, thickness: 0.32 });
  RAIL_STEPS.reduce((level, { half, high }, index) => {
    const isTop = index === RAIL_STEPS.length - 1;
    const soiled: Add = (geometry, placement) => add(withGrime(geometry, (_, y) => (isTop ? (y > 0 ? 0 : GRIMY.cap) : GRIMY.underCap)), placement);
    addSlopedBar(soiled, { from, to, bottom: level, top: level + high, thickness: half * 2 });
    return level + high;
  }, height - rail);
  addBalusters(add, [from, to]);
  const turn = -Math.atan2(to.z - from.z, to.x - from.x);
  const ends = pedestals === "both" ? [from, to] : pedestals === "start" ? [from] : [];
  for (const end of ends) addPedestal(add, end, turn);
}
