import { BoxGeometry, CylinderGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addSlopedBar } from "../../../src/architecture/balustrade";
import type { RunPoint } from "../../../src/architecture/balustrade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, quadsGeometry } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

const SCANNED = [[-360, -13.53], [-356, -13.18], [-349, -13.02], [-342, -12.99], [-334, -12.95], [-326, -12.85], [-318, -12.72], [-310, -12.63], [-302, -12.53], [-294, -12.43], [-286, -12.4], [-278, -12.4], [-270, -12.46], [-262, -12.58], [-254, -12.68], [-246, -12.8], [-238, -12.91], [-230, -13], [-222, -13.04], [-213.4, -13.07]] as const;
const LANDING = { west: -211, east: -207.4, north: -261.9, south: -256.8, y: -13.73 } as const;
const GROUND = { north: -14.95, south: -15.03, below: -16.4 } as const;
const BED = -21;
const DECK = { half: 2, slab: 0.22, girder: 1.92, web: 0.12, step: 2 } as const;
const PIERS = [-345.3, -310, -254, -218.8] as const;
const DEPTH = { shallow: 1, deep: 2.1 } as const;
const PYLON = { alongHalf: 1.2, inner: 2.02, outer: 3.5, above: 1.55 } as const;
const RAILING = { height: 1.22, picket: 0.32, post: 2 } as const;
const ABUTMENT = { west: -217.6, east: LANDING.west, half: 2.75 } as const;
const PARAPET = { height: 0.95, thick: 0.42, proud: 0.04 } as const;
const STAIR = { west: -210.5, east: -207.9, treads: 7, going: 0.32, cheek: 0.42 } as const;
const PLANTER = { west: LANDING.east, east: -204, north: -264, south: -253.8, rim: -14.42, soil: -14.56, curb: 0.3 } as const;
const RAMP = { x: -230, z: -268.35, half: 0.95, east: -213.6, slab: 0.3, wall: 0.2 } as const;

const axisAt = (x: number): number => -259.35 + (x + 236) * 0.0098;

function heightAt(x: number): number {
  const next = Math.max(1, SCANNED.findIndex(([end]) => end >= x));
  const [[x0, y0], [x1, y1]] = [SCANNED[next - 1] ?? SCANNED[0], SCANNED[next] ?? SCANNED[SCANNED.length - 1] ?? SCANNED[0]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

const onDeck = (x: number, across = 0): RunPoint => ({ x, y: heightAt(x), z: axisAt(x) + across });
const stops = (from: number, to: number, step: number): number[] => {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);
};
const DECK_END = SCANNED[SCANNED.length - 1]?.[0] ?? LANDING.west;
const LINE: readonly RunPoint[] = [...stops(SCANNED[0][0], DECK_END, DECK.step).map((x) => onDeck(x)), { x: LANDING.west, y: LANDING.y, z: axisAt(LANDING.west) }];

export function girderDepth(x: number): number {
  const next = PIERS.findIndex((pier) => pier >= x);
  const [from, to] = [PIERS[next - 1], PIERS[next]];
  if (from === undefined || to === undefined) return DEPTH.deep;
  const fromMiddle = (2 * (x - from)) / (to - from) - 1;
  return DEPTH.shallow + (DEPTH.deep - DEPTH.shallow) * fromMiddle ** 2;
}

const RAMP_LINE: readonly RunPoint[] = [
  { x: RAMP.x, y: heightAt(RAMP.x), z: axisAt(RAMP.x) - DECK.half },
  { x: RAMP.x, y: -13.55, z: RAMP.z + RAMP.half },
  { x: RAMP.x, y: -13.55, z: RAMP.z },
  { x: RAMP.x + RAMP.half, y: -13.55, z: RAMP.z },
  { x: RAMP.east, y: -14.7, z: RAMP.z },
];

export const FOOTBRIDGE_AREA: Ring = [[-360, -273], [-206, -273], [-206, -254], [-360, -254]];
const MIDDLE_OF_STAIR = (STAIR.west + STAIR.east) / 2;
const RUN = (STAIR.treads + 1) * STAIR.going;
const flightDeck = (z: number, away: number, ground: number): Deck => ({
  kind: "path", width: STAIR.east - STAIR.west,
  points: [{ x: MIDDLE_OF_STAIR, y: LANDING.y, z }, { x: MIDDLE_OF_STAIR, y: ground, z: z + away * RUN }],
});
export const footbridgeDecks: readonly Deck[] = [
  { kind: "path", width: DECK.half * 2, points: LINE },
  { kind: "path", width: LANDING.south - LANDING.north, points: [LANDING.west, LANDING.east].map((x) => ({ x, y: LANDING.y, z: (LANDING.north + LANDING.south) / 2 })) },
  flightDeck(LANDING.north, -1, GROUND.north),
  flightDeck(LANDING.south, 1, GROUND.south),
  { kind: "path", width: RAMP.half * 2, points: RAMP_LINE },
];
export const footbridgeWalls: readonly Ring[] = [
  [[PLANTER.west, PLANTER.north], [PLANTER.east, PLANTER.north], [PLANTER.east, PLANTER.south], [PLANTER.west, PLANTER.south]],
  ...PIERS.flatMap((x) => [-1, 1].map((side): Ring => {
    const [inner, outer] = [axisAt(x) + side * (PYLON.inner + 0.5), axisAt(x) + side * PYLON.outer];
    return [[x - PYLON.alongHalf, inner], [x + PYLON.alongHalf, inner], [x + PYLON.alongHalf, outer], [x - PYLON.alongHalf, outer]];
  })),
];
export const footbridgePlants = stops(PLANTER.north + 1, PLANTER.south - 1, 1.3).map((z, index) => ({ x: -205.6 + (index % 2) * 0.4, z, height: 1.5, crownRadius: 0.8, species: "shrub" as const }));

export function buildFootbridge(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addPath(kit, "concrete", LINE, { bottom: -DECK.slab, top: 0, thickness: DECK.half * 2 });
  for (const side of [-1, 1]) addGirder(kit, side);
  for (const x of PIERS) addPier(kit, x);
  addDeckRailings(kit);
  addEastEnd(kit);
  addRamp(kit);
  return kit.build();
}

type Section = Readonly<{ bottom: number; top: number; thickness: number }>;

function addPath(kit: Kit, material: FacadeMaterial, path: readonly RunPoint[], section: Section): void {
  path.slice(1).forEach((to, index) => addSlopedBar((geometry, placement) => kit.add(material, geometry, placement), { from: path[index] ?? to, to, ...section }));
}

function addGirder(kit: Kit, side: number): void {
  const [first, last] = [PIERS[0], PIERS[PIERS.length - 1] ?? PIERS[0]];
  const xs = stops(first, last, 1);
  const outer = (x: number, extra = 0): number => axisAt(x) + side * (DECK.girder + DECK.web / 2 + extra);
  const inner = (x: number, extra = 0): number => axisAt(x) + side * (DECK.girder - DECK.web / 2 - extra);
  const quads = xs.slice(1).flatMap((x1, index) => {
    const x0 = xs[index] ?? x1;
    const [top0, top1, low0, low1] = [heightAt(x0) + 0.03, heightAt(x1) + 0.03, heightAt(x0) - girderDepth(x0), heightAt(x1) - girderDepth(x1)];
    const faces = [outer, inner].map((face, which) => ({ corners: [[x0, low0, face(x0)], [x1, low1, face(x1)], [x1, top1, face(x1)], [x0, top0, face(x0)]] as const, isFlipped: (which === 0) === (side < 0) }));
    const flange = [[x0, low0, inner(x0, 0.12)], [x1, low1, inner(x1, 0.12)], [x1, low1, outer(x1, 0.12)], [x0, low0, outer(x0, 0.12)]] as const;
    return [...faces.map(({ corners: [a, b, c, d], isFlipped }) => (isFlipped ? ([d, c, b, a] as const) : ([a, b, c, d] as const))), side > 0 ? flange : ([flange[3], flange[2], flange[1], flange[0]] as const)];
  });
  kit.add("copper", quadsGeometry(quads));
  addPath(kit, "copper", stops(first, last, DECK.step).map((x) => onDeck(x, side * DECK.girder)), { bottom: 0, top: 0.09, thickness: 0.34 });
  for (const x of stops(first, last, 3.5)) {
    const high = girderDepth(x);
    kit.add("copper", new BoxGeometry(0.1, high, 0.12), new Matrix4().makeTranslation(x, heightAt(x) - high / 2, outer(x, 0.05)));
  }
}

function addPier(kit: Kit, x: number): void {
  const [deck, axis] = [heightAt(x), axisAt(x)];
  const top = deck + PYLON.above;
  kit.add("concrete", boxBetween([x - 0.7, BED, axis - PYLON.inner], [x + 0.7, deck - DEPTH.deep, axis + PYLON.inner]));
  for (const side of [-1, 1]) {
    const [near, far] = [axis + side * PYLON.inner, axis + side * PYLON.outer].sort((a, b) => a - b) as [number, number];
    const block = (grow: number, bottom: number, high: number): BufferGeometry => boxBetween([x - PYLON.alongHalf - grow, bottom, near - grow], [x + PYLON.alongHalf + grow, high, far + grow]);
    kit.add("concrete", block(0, BED, top));
    kit.add("concrete", block(0.35, BED, Math.max(-16.9, BED + 1)));
    kit.add("concrete", block(0.06, top, top + 0.14));
    addLamp(kit, { x, y: top + 0.14, z: (near + far) / 2 });
  }
}

function addLamp(kit: Kit, { x, y, z }: RunPoint): void {
  const at = (above: number): Matrix4 => new Matrix4().makeTranslation(x, y + above, z);
  kit.add("bronze", new CylinderGeometry(0.17, 0.24, 0.24, 8), at(0.12));
  kit.add("bronze", new CylinderGeometry(0.07, 0.11, 1.1, 8), at(0.79));
  kit.add("frostedGlass", new CylinderGeometry(0.2, 0.17, 0.5, 8), at(1.6));
  kit.add("bronze", new CylinderGeometry(0.1, 0.26, 0.2, 8), at(1.95));
  for (const turn of [0, 1, 2, 3]) kit.add("bronze", new BoxGeometry(0.035, 0.52, 0.035), at(1.6).multiply(new Matrix4().makeRotationY((turn * Math.PI) / 2 + Math.PI / 4)).multiply(new Matrix4().makeTranslation(0.2, 0, 0)));
}

function addRailing(kit: Kit, path: readonly RunPoint[]): void {
  addPath(kit, "copper", path, { bottom: RAILING.height - 0.07, top: RAILING.height, thickness: 0.08 });
  addPath(kit, "copper", path, { bottom: 0.1, top: 0.15, thickness: 0.05 });
  path.slice(1).forEach((to, index) => {
    const from = path[index] ?? to;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const count = Math.max(1, Math.round(length / RAILING.picket));
    for (let part = 0; part <= count; part++) {
      const share = part / count;
      const thick = part === 0 ? 0.08 : 0.022;
      kit.add("copper", new BoxGeometry(thick, RAILING.height, thick), new Matrix4().makeTranslation(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share + RAILING.height / 2, from.z + (to.z - from.z) * share));
    }
  });
}

function addDeckRailings(kit: Kit): void {
  const along = (from: number, to: number, side: number): RunPoint[] => stops(from, to, RAILING.post).map((x) => onDeck(x, side * DECK.girder));
  const spans = PIERS.slice(1).map((to, index) => [(PIERS[index] ?? to) + PYLON.alongHalf, to - PYLON.alongHalf] as const);
  for (const [from, to] of spans) {
    addRailing(kit, along(from, to, 1));
    const hasRamp = from < RAMP.x && RAMP.x < to;
    for (const [start, end] of hasRamp ? [[from, RAMP.x - RAMP.half], [RAMP.x + RAMP.half, to]] as const : [[from, to]] as const) addRailing(kit, along(start, end, -1));
  }
  for (const side of [-1, 1]) addRailing(kit, along(SCANNED[0][0], PIERS[0] - PYLON.alongHalf, side));
}

function addEastEnd(kit: Kit): void {
  const { half } = ABUTMENT;
  const [middle, deck] = [axisAt(ABUTMENT.west), heightAt(DECK_END)];
  kit.add("rubbleStone", boxBetween([ABUTMENT.west, GROUND.below, middle - half], [DECK_END, deck - 0.03, middle + half]));
  kit.add("rubbleStone", boxBetween([DECK_END, GROUND.below, middle - half], [LANDING.west, LANDING.y - 0.02, middle + half]));
  for (const side of [-1, 1]) {
    const edge = LINE.filter(({ x }) => x > ABUTMENT.west).map((point) => ({ ...point, z: middle + side * (half + PARAPET.proud - PARAPET.thick / 2) }));
    addPath(kit, "rubbleStone", edge, { bottom: -0.5, top: PARAPET.height, thickness: PARAPET.thick });
    addPath(kit, "smoothStone", edge, { bottom: PARAPET.height, top: PARAPET.height + 0.12, thickness: PARAPET.thick + 0.12 });
  }
  kit.add("rubbleStone", boxBetween([LANDING.west, GROUND.below, LANDING.north], [LANDING.east, LANDING.y - 0.06, LANDING.south]));
  kit.add("smoothStone", boxBetween([LANDING.west, LANDING.y - 0.06, LANDING.north], [LANDING.east, LANDING.y, LANDING.south]));
  kit.add("rubbleStone", boxBetween([LANDING.east - PARAPET.thick, LANDING.y, LANDING.north], [LANDING.east, LANDING.y + 0.8, LANDING.south]));
  kit.add("smoothStone", boxBetween([LANDING.east - PARAPET.thick - 0.06, LANDING.y + 0.8, LANDING.north], [LANDING.east + 0.06, LANDING.y + 0.92, LANDING.south]));
  addFlight(kit, { z: LANDING.north, away: -1, ground: GROUND.north });
  addFlight(kit, { z: LANDING.south, away: 1, ground: GROUND.south });
  addPlanter(kit);
}

function addFlight(kit: Kit, { z, away, ground }: Readonly<{ z: number; away: number; ground: number }>): void {
  const riser = (LANDING.y - ground) / (STAIR.treads + 1);
  for (let tread = 1; tread <= STAIR.treads; tread++) {
    const [near, far] = [z + away * (tread - 1) * STAIR.going, z + away * tread * STAIR.going];
    kit.add("smoothStone", boxBetween([STAIR.west, GROUND.below, Math.min(near, far)], [STAIR.east, LANDING.y - tread * riser, Math.max(near, far)]));
  }
  for (const x of [STAIR.west - STAIR.cheek / 2, STAIR.east + STAIR.cheek / 2]) {
    const [from, to] = [{ x, y: LANDING.y, z }, { x, y: ground + riser, z: z + away * STAIR.treads * STAIR.going }];
    addPath(kit, "rubbleStone", [from, to], { bottom: -1.4, top: 0.28, thickness: STAIR.cheek });
    addPath(kit, "smoothStone", [from, to], { bottom: 0.28, top: 0.38, thickness: STAIR.cheek + 0.1 });
    addPath(kit, "bronze", [from, to], { bottom: 0.95, top: 1, thickness: 0.05 });
    for (const { y, z: foot } of [from, to]) kit.add("bronze", new BoxGeometry(0.05, 0.62, 0.05), new Matrix4().makeTranslation(x, y + 0.69, foot));
  }
}

function addPlanter(kit: Kit): void {
  const { west, east, north, south, rim, soil, curb } = PLANTER;
  kit.add("darkRoof", boxBetween([west, GROUND.below, north + curb], [east - curb, soil, south - curb]));
  kit.add("rubbleStone", boxBetween([west, GROUND.below, north], [east, rim, north + curb]));
  kit.add("rubbleStone", boxBetween([west, GROUND.below, south - curb], [east, rim, south]));
  kit.add("rubbleStone", boxBetween([east - curb, GROUND.below, north + curb], [east, rim, south - curb]));
}

function addRamp(kit: Kit): void {
  const [start, bend, , turn, end] = RAMP_LINE as readonly [RunPoint, RunPoint, RunPoint, RunPoint, RunPoint];
  const { half, slab, wall, x, z } = RAMP;
  const legs = [[start, bend], [turn, end]] as const;
  for (const leg of legs) addPath(kit, "concrete", leg, { bottom: -slab, top: 0, thickness: half * 2 });
  kit.add("concrete", boxBetween([x - half, bend.y - slab, z - half], [x + half, bend.y, z + half]));
  const outerLine: readonly RunPoint[] = [{ ...start, x: x - half }, { ...bend, x: x - half }, { x: x - half, y: bend.y, z: z - half }, { ...turn, z: z - half }, { ...end, z: z - half }];
  const innerLine: readonly RunPoint[] = [{ ...start, x: x + half }, { x: x + half, y: bend.y, z: z + half }, { ...end, z: z + half }];
  for (const line of [outerLine, innerLine]) {
    addPath(kit, "smoothStone", line, { bottom: -3, top: 0.1, thickness: wall });
    addRailing(kit, line);
  }
}
