import { CylinderGeometry, Matrix4, TorusGeometry } from "three";
import { addPlane } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { requirePresent } from "../invariant";
import type { Ring } from "../world/rings";
import { facadeFrame, northSideEastward, offsetPath, placedIn, sweepGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type YardSpot = Readonly<{ x: number; z: number; ground: number; turn?: number }>;
export type RaisedBed = Readonly<{ outline: readonly PlanPoint[]; ground: number; top: number; wall: FacadeMaterial }>;
const METAL: FacadeMaterial = "bronze";
const SUNK = 0.2;
const BENCH = { wide: 1.8, deep: 0.5, seat: 0.45, back: 0.85 } as const;
const BIN = { wide: 0.6, high: 0.95, lid: 0.12 } as const;
const TABLE = { wide: 1.8, deep: 0.8, high: 0.76, seat: 0.47 } as const;
const BED = { thick: 0.3, soil: 0.08 } as const;

function frameAt({ x, z, turn = 0 }: YardSpot, { wide, deep }: Readonly<{ wide: number; deep: number }>): FacadeFrame {
  const [alongX, alongZ] = [Math.cos(turn), Math.sin(turn)];
  const front = { x: x - (alongZ * deep) / 2, z: z + (alongX * deep) / 2 };
  const end = (share: number): PlanPoint => ({ x: front.x + alongX * wide * share, z: front.z + alongZ * wide * share });
  return facadeFrame(end(0.5), end(-0.5));
}

export function addBench(kit: Kit, spot: YardSpot & Readonly<{ wide?: number; slats?: FacadeMaterial }>): void {
  const { deep, seat, back } = BENCH;
  const { wide = BENCH.wide, slats = METAL } = spot;
  const frame = frameAt(spot, { wide, deep });
  const { ground } = spot;
  for (const slat of [0, 1, 2, 3]) addBox(kit, frame, slats, { x: wide / 2, bottom: ground + seat - 0.04, top: ground + seat, width: wide, back: -deep + slat * 0.125 + 0.02, front: -deep + slat * 0.125 + 0.115 });
  for (const level of [0.55, 0.67, 0.79]) addBox(kit, frame, slats, { x: wide / 2, bottom: ground + level - 0.04, top: ground + level + 0.05, width: wide, back: -deep - 0.03, front: -deep });
  for (const x of [0.12, wide - 0.12]) {
    addBox(kit, frame, METAL, { x, bottom: ground - SUNK, top: ground + back, width: 0.05, back: -deep - 0.03, front: -deep + 0.03 });
    addBox(kit, frame, METAL, { x, bottom: ground - SUNK, top: ground + 0.65, width: 0.05, back: -0.05, front: 0 });
  }
}

export function addLitterBin(kit: Kit, spot: YardSpot): void {
  const { wide, high, lid } = BIN;
  const frame = frameAt(spot, { wide, deep: wide });
  addBox(kit, frame, METAL, { x: wide / 2, bottom: spot.ground - SUNK, top: spot.ground + high, width: wide, back: -wide, front: 0 });
  addBox(kit, frame, METAL, { x: wide / 2, bottom: spot.ground + high, top: spot.ground + high + lid, width: wide - 0.16, back: -wide + 0.08, front: -0.08 });
}

const ROUND_BIN = { radius: 0.31, high: 0.9, lid: 0.07, slats: 22, slat: 0.045 } as const;

export function addRoundBin(kit: Kit, { x, z, ground }: YardSpot): void {
  const { radius, high, lid, slats, slat } = ROUND_BIN;
  const upright = (size: number, [bottom, top]: readonly [number, number]): void => kit.add(METAL, new CylinderGeometry(size, size, top - bottom, 24), new Matrix4().makeTranslation(x, ground + (bottom + top) / 2, z));
  upright(radius - 0.05, [-SUNK, high]);
  upright(radius, [high, high + lid]);
  upright(radius - 0.12, [high + lid, high + lid + 0.03]);
  for (const level of [0.05, 0.5, high - 0.12]) upright(radius - 0.005, [level, level + 0.05]);
  for (let index = 0; index < slats; index++) {
    const turn = (index / slats) * 2 * Math.PI;
    kit.add(METAL, new CylinderGeometry(slat / 2, slat / 2, high, 4), new Matrix4().makeTranslation(x + Math.cos(turn) * (radius - slat / 2), ground + high / 2, z + Math.sin(turn) * (radius - slat / 2)));
  }
}

export function addPicnicTable(kit: Kit, spot: YardSpot): void {
  const { wide, deep, high, seat } = TABLE;
  const frame = frameAt(spot, TABLE);
  const { ground } = spot;
  const across = { x: wide / 2, width: wide };
  addBox(kit, frame, METAL, { ...across, bottom: ground + high - 0.06, top: ground + high, back: -deep, front: 0 });
  for (const back of [-1.35, 0.25]) addBox(kit, frame, METAL, { ...across, bottom: ground + seat - 0.05, top: ground + seat, back, front: back + 0.3 });
  addBox(kit, frame, METAL, { x: across.x, width: 0.12, bottom: ground - SUNK, top: ground + high - 0.06, back: -0.46, front: -0.34 });
  addBox(kit, frame, METAL, { x: across.x, width: 0.06, bottom: ground + 0.36, top: ground + 0.42, back: -1.3, front: 0.5 });
}

const POLE = { foot: 0.13, head: 0.09, arm: 0.5 } as const;
const HEAD = { wide: 0.32, deep: 0.55, high: 0.14 } as const;

export function addPoleLamp(kit: Kit, spot: YardSpot & Readonly<{ high: number; isDouble?: boolean }>): void {
  const { ground, high, isDouble = false } = spot;
  const reach = POLE.arm + HEAD.deep;
  const frame = frameAt(spot, { wide: HEAD.wide, deep: 0 });
  const x = HEAD.wide / 2;
  kit.add("tanPrecast", new CylinderGeometry(POLE.head, POLE.foot, high + SUNK, 12), placedIn(frame, x, ground + (high - SUNK) / 2, 0));
  addBox(kit, frame, METAL, { x, bottom: ground + high - 0.35, top: ground + high + 0.05, width: 2 * POLE.foot, back: -POLE.foot, front: POLE.foot });
  addBox(kit, frame, METAL, { x, bottom: ground + high - HEAD.high, top: ground + high, width: HEAD.wide, back: isDouble ? -reach : 0, front: reach });
  for (const back of isDouble ? [POLE.arm, 0.05 - reach] : [POLE.arm]) addBox(kit, frame, "downlight", { x, bottom: ground + high - HEAD.high - 0.01, top: ground + high - HEAD.high, width: HEAD.wide - 0.08, back, front: back + HEAD.deep - 0.05 });
}

const HOOP = { wide: 0.75, high: 0.85, tube: 0.03 } as const;

export function addBikeHoop(kit: Kit, spot: YardSpot): void {
  const { wide, high, tube } = HOOP;
  const frame = frameAt(spot, { wide, deep: 0 });
  const arch = new TorusGeometry(wide / 2, tube, 6, 14, Math.PI);
  kit.add(METAL, arch, placedIn(frame, wide / 2, spot.ground + high - wide / 2, 0));
  for (const x of [0, wide]) kit.add(METAL, new CylinderGeometry(tube, tube, high - wide / 2 + SUNK, 6), placedIn(frame, x, spot.ground + (high - wide / 2 - SUNK) / 2, 0));
}

export function bedRims(corners: readonly PlanPoint[]): Ring[] {
  const outline = northSideEastward(corners);
  const inner = offsetPath(outline, true, -BED.thick);
  const cornerOf = (path: readonly PlanPoint[], index: number): readonly [number, number] => {
    const { x, z } = requirePresent(path[index % outline.length], "bed corner");
    return [x, z];
  };
  return outline.map((_, index) => [cornerOf(outline, index), cornerOf(outline, index + 1), cornerOf(inner, index + 1), cornerOf(inner, index)]);
}

const WAVE = { wide: 0.26, high: 0.86, tube: 0.03, low: 0.09, bend: 0.12 } as const;

export function addWaveRack(kit: Kit, spot: YardSpot & Readonly<{ hoops: number; pitch: number; metal?: FacadeMaterial }>): void {
  const { hoops, pitch, ground, metal = METAL } = spot;
  const { wide, high, tube, low, bend } = WAVE;
  const frame = frameAt(spot, { wide: (hoops - 1) * pitch + wide, deep: 0 });
  const shoulder = high - wide / 2;
  const upright = (x: number, bottom: number): void => kit.add(metal, new CylinderGeometry(tube, tube, shoulder - bottom, 8), placedIn(frame, x, ground + (shoulder + bottom) / 2, 0));
  for (let hoop = 0; hoop < hoops; hoop++) {
    const left = hoop * pitch;
    kit.add(metal, new TorusGeometry(wide / 2, tube, 6, 12, Math.PI), placedIn(frame, left + wide / 2, ground + shoulder, 0));
    upright(left, hoop === 0 ? -SUNK : low + bend);
    upright(left + wide, hoop === hoops - 1 ? -SUNK : low + bend);
    if (hoop === hoops - 1) continue;
    const [from, to] = [left + wide, left + pitch];
    kit.add(metal, new CylinderGeometry(tube, tube, to - from - 2 * bend, 8).rotateZ(Math.PI / 2), placedIn(frame, (from + to) / 2, ground + low, 0));
    for (const [x, turn] of [[from + bend, Math.PI], [to - bend, 1.5 * Math.PI]] as const) kit.add(metal, new TorusGeometry(bend, tube, 6, 6, Math.PI / 2).rotateZ(turn), placedIn(frame, x, ground + low + bend, 0));
  }
}

export function addRaisedBed(kit: Kit, { outline: corners, ground, top, wall }: RaisedBed): void {
  const outline = northSideEastward(corners);
  kit.add(wall, sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: ground - SUNK }, { out: 0, y: top }, { out: -BED.thick, y: top }, { out: -BED.thick, y: top - BED.soil }] }));
  addPlane(kit, { outline, height: top - BED.soil, material: "darkTimber", facing: "up" });
}
