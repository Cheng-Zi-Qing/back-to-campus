import { requirePresent } from "../invariant";
import { addPlane } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit, Side } from "./facade";
import { facadeFrame, sweepGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";
import { addPatchworkWall } from "./patchworkWall";
import type { Rect } from "./patchworkWall";

export type Fill = "tall" | "strip" | "none";
export type FoldedBay = Readonly<{
  center: number; halfFlat: number; reach: number; bottom: number; top: number; heads: readonly number[];
  fill: Readonly<{ front: Fill; low: Fill; high: Fill }>;
}>;
export type FaceWindow = Readonly<{ center: number; width: number; head: number; high: number; bars?: number; transom?: boolean }>;
export type FaceGap = Readonly<{ from: number; to: number; bottom: number; top: number }>;
export type BayFace = Readonly<{
  side: Side; at: number; from: number; to: number; foot: number; top: number;
  bays: readonly FoldedBay[]; windows: readonly FaceWindow[]; gaps?: readonly FaceGap[];
}>;
export type WindowSizes = Readonly<{ strip: number; tall: number; transom: number; reveal: number }>;
export type BayLook = Readonly<{ wall: FacadeMaterial; glass: FacadeMaterial; metal: FacadeMaterial; under: FacadeMaterial; joint?: FacadeMaterial; joints?: readonly number[]; windows: WindowSizes }>;
type Spot = Readonly<{ along: number; out: number }>;
type Pane = Rect & Readonly<{ bars: number; hasTransom: boolean }>;
type Panel = Readonly<{ frame: FacadeFrame; bottom: number; top: number; panes: readonly Pane[]; gaps?: readonly Rect[] }>;

const MARGIN = { front: 0.03, base: 0.03 } as const;
const BAR = { wide: 0.07, thin: 0.045, deep: 0.06 } as const;
const GLASS_THICK = 0.02;
const JOINT = 0.012;
const COPING = { high: 0.14, out: 0.06, thick: 0.35 } as const;
const EVEN = 1e-6;

const placeOn = ({ side, at }: Pick<BayFace, "side" | "at">, { along, out }: Spot): PlanPoint => {
  switch (side) {
    case "north": return { x: along, z: at - out };
    case "south": return { x: along, z: at + out };
    case "east": return { x: at + out, z: along };
    case "west": return { x: at - out, z: along };
  }
};
const isRising = (side: Side): boolean => side === "north" || side === "east";
const clockwise = <Item>(face: Pick<BayFace, "side">, items: readonly Item[]): readonly Item[] => (isRising(face.side) ? items : items.toReversed());
const halfBase = ({ halfFlat, reach }: FoldedBay): number => halfFlat + reach;
const meets = (one: FoldedBay, other: FoldedBay): boolean => one.top > other.bottom + EVEN && other.top > one.bottom + EVEN;

function footOf(bay: FoldedBay, way: 1 | -1, others: readonly FoldedBay[]): Spot {
  const foot = bay.center + way * halfBase(bay);
  const beside = others.find((other) => other !== bay && meets(bay, other) && way * (other.center - bay.center) > 0 && way * (foot - (other.center - way * halfBase(other))) > EVEN);
  if (beside === undefined) return { along: foot, out: 0 };
  const along = (foot + beside.center - way * halfBase(beside)) / 2;
  return { along, out: Math.abs(foot - along) };
}

function profileOf(bay: FoldedBay, others: readonly FoldedBay[]): readonly Spot[] {
  const front = [bay.center - bay.halfFlat, bay.center + bay.halfFlat].map((along) => ({ along, out: bay.reach }));
  return [footOf(bay, -1, others), ...(bay.halfFlat > EVEN ? front : front.slice(1)), footOf(bay, 1, others)];
}

export function topEdge(face: BayFace): readonly PlanPoint[] {
  const crowned = face.bays.filter(({ top }) => top >= face.top - EVEN).toSorted((one, other) => one.center - other.center);
  const spots = [{ along: face.from, out: 0 }, ...crowned.flatMap((bay) => profileOf(bay, crowned)), { along: face.to, out: 0 }];
  const kept = spots.filter((spot, index) => index === 0 || Math.hypot(spot.along - (spots[index - 1]?.along ?? 0), spot.out - (spots[index - 1]?.out ?? 0)) > EVEN);
  return clockwise(face, kept).map((spot) => placeOn(face, spot));
}

export function roofOutline(faces: readonly BayFace[]): readonly PlanPoint[] {
  const points = faces.flatMap(topEdge);
  return points.filter(({ x, z }, index) => {
    const before = requirePresent(points.at(index - 1), "roof corner");
    return Math.hypot(x - before.x, z - before.z) > EVEN;
  });
}

export function addBayFace(kit: Kit, face: BayFace, look: BayLook): void {
  const frame = frameBetween(face, { along: face.from, out: 0 }, { along: face.to, out: 0 });
  const xOf = (along: number): number => (isRising(face.side) ? face.to - along : along - face.from);
  const spanOf = (from: number, to: number) => ({ left: Math.min(xOf(from), xOf(to)), right: Math.max(xOf(from), xOf(to)) });
  const panes = face.windows.map(({ center, width, head, high, bars = 0, transom = false }): Pane => ({ ...spanOf(center - width / 2, center + width / 2), bottom: head - high, top: head, bars, hasTransom: transom }));
  const gaps = (face.gaps ?? []).map(({ from, to, bottom, top }): Rect => ({ ...spanOf(from, to), bottom, top }));
  addPanel(kit, { frame, bottom: face.foot, top: face.top, panes, gaps }, look);
  for (const bay of face.bays) addBay(kit, face, { bay, look });
}

function frameBetween(face: BayFace, low: Spot, high: Spot): FacadeFrame {
  const [start, end] = clockwise(face, [placeOn(face, low), placeOn(face, high)]);
  return facadeFrame(requirePresent(start, "panel start"), requirePresent(end, "panel end"));
}

function addBay(kit: Kit, face: BayFace, { bay, look }: Readonly<{ bay: FoldedBay; look: BayLook }>): void {
  const { center, halfFlat, reach, bottom, top } = bay;
  const [low, high] = [{ along: center - halfFlat, out: reach }, { along: center + halfFlat, out: reach }];
  const feet = ([-1, 1] as const).map((way) => ({ along: center + way * halfBase(bay), out: 0 }));
  const seen = ([-1, 1] as const).map((way) => footOf(bay, way, face.bays));
  const add = (from: Spot, to: Spot, panes: (width: number) => readonly Pane[]): void => {
    const frame = frameBetween(face, from, to);
    addPanel(kit, { frame, bottom, top, panes: panes(frame.width) }, look);
  };
  const slanted = (way: 0 | 1) => (width: number): readonly Pane[] => {
    const hidden = requirePresent(seen[way], "bay foot").out * Math.SQRT2;
    const isBaseOnLeft = (way === 0) !== isRising(face.side);
    const [left, right] = isBaseOnLeft ? [hidden + MARGIN.base, width - MARGIN.front] : [MARGIN.front, width - hidden - MARGIN.base];
    return panesOf(way === 0 ? bay.fill.low : bay.fill.high, { left, right, bay, look, bars: 0 });
  };
  add(requirePresent(feet[0], "low foot"), low, slanted(0));
  if (halfFlat > EVEN) add(low, high, (width) => panesOf(bay.fill.front, { left: MARGIN.front, right: width - MARGIN.front, bay, look, bars: 1 }));
  add(high, requirePresent(feet[1], "high foot"), slanted(1));
  const edge = profileOf(bay, face.bays).map((spot) => placeOn(face, spot));
  const lid = [...edge, ...[...seen].reverse().map(({ along }) => placeOn(face, { along, out: 0 }))].filter(({ x, z }, index, all) => {
    const before = requirePresent(all.at(index - 1), "bay corner");
    return Math.hypot(x - before.x, z - before.z) > EVEN;
  });
  if (bottom > face.foot + EVEN) addPlane(kit, { outline: lid, height: bottom, material: look.under, facing: "down" });
  if (top < face.top - EVEN) addLid(kit, { lid, edge: clockwise(face, edge), top, look });
}

function addLid(kit: Kit, { lid, edge, top, look }: Readonly<{ lid: readonly PlanPoint[]; edge: readonly PlanPoint[]; top: number; look: BayLook }>): void {
  addPlane(kit, { outline: lid, height: top - COPING.high, material: "roof", facing: "up" });
  addCoping(kit, { path: edge, closed: false, top, metal: look.metal });
}

export function addCoping(kit: Kit, { path, closed, top, metal }: Readonly<{ path: readonly PlanPoint[]; closed: boolean; top: number; metal: FacadeMaterial }>): void {
  const { high, out, thick } = COPING;
  kit.add(metal, sweepGeometry({ path, closed, profile: [{ out: 0, y: top - high }, { out, y: top - high }, { out, y: top }, { out: -thick, y: top }, { out: -thick, y: top - high }] }));
}

type Spread = Readonly<{ left: number; right: number; bay: FoldedBay; look: BayLook; bars: number }>;

function panesOf(fill: Fill, { left, right, bay, look, bars }: Spread): readonly Pane[] {
  if (fill === "none") return [];
  const high = look.windows[fill];
  return bay.heads.map((head) => ({ left, right, bottom: head - high, top: head, bars: fill === "strip" ? bars : 0, hasTransom: fill === "tall" }));
}

function addPanel(kit: Kit, { frame, bottom, top, panes, gaps = [] }: Panel, look: BayLook): void {
  const { wall: base, joint = look.metal, joints = [], windows: { reveal } } = look;
  const patches = joints.filter((level) => level > bottom && level < top).map((level) => ({ left: 0, right: frame.width, bottom: level - JOINT / 2, top: level + JOINT / 2, material: joint }));
  addPatchworkWall(kit, frame, { left: 0, right: frame.width, bottom, top, base, patches, openings: [...panes, ...gaps], reveal });
  for (const pane of panes) addPane(kit, frame, { pane, look });
}

function addPane(kit: Kit, frame: FacadeFrame, { pane, look }: Readonly<{ pane: Pane; look: BayLook }>): void {
  const { left, right, bottom, top, bars, hasTransom } = pane;
  const { glass, metal, windows: { reveal, transom } } = look;
  const [x, width] = [(left + right) / 2, right - left];
  const depth = { back: -reveal, front: -reveal + BAR.deep } as const;
  addBox(kit, frame, glass, { x, width, bottom, top, back: -reveal - GLASS_THICK, front: -reveal });
  for (const side of [-1, 1]) addBox(kit, frame, metal, { x: x + (side * (width - BAR.wide)) / 2, width: BAR.wide, bottom, top, ...depth });
  const inner = width - 2 * BAR.wide;
  const levels = [[bottom + BAR.wide / 2, BAR.wide], [top - BAR.wide / 2, BAR.wide], ...(hasTransom ? [[top - transom, BAR.thin]] : [])] as const;
  for (const [level = 0, wide = 0] of levels) addBox(kit, frame, metal, { x, width: inner, bottom: level - wide / 2, top: level + wide / 2, ...depth });
  for (let bar = 1; bar <= bars; bar++) addBox(kit, frame, metal, { x: left + (width * bar) / (bars + 1), width: BAR.thin, bottom: bottom + BAR.wide, top: hasTransom ? top - transom - BAR.thin / 2 : top - BAR.wide, ...depth });
}
