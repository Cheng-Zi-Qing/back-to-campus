import { addPanelJoints } from "../../../src/architecture/panelJoints";
import type { BufferGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import { addSeating, clippedSouthOf, decksAlong } from "../../../src/architecture/grandstand";
import type { Edge, Rake, SeatingBlock, StandOpening } from "../../../src/architecture/grandstand";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, facadeFrame, offsetPath, placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { archedWall } from "../../../src/architecture/romanesque";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";
import { addSouthGate, SOUTH_GATE_WALLS } from "./kinnickGate";
import { addKinnickGrounds, FENCE_WALLS } from "./kinnickGrounds";
import { addBrickWall, addEastFacade, addNorthFacade, BRICK, GROUND, WALL_TOP } from "./kinnickShell";
import { addPressBox, PRESS_BOX_SIGNS, PRESS_BOX_WALL } from "./kinnickPressBox";

export const KINNICK_IDS = [724621202, 724621203, 724621204, 724621205, 724621206, 964944654] as const;

const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const FIELD = -1.6;

const EAST_RAKE: Rake = [{ share: 0, y: -0.3 }, { share: 0.14, y: 2 }, { share: 0.26, y: 4.1 }, { share: 0.38, y: 6.5 }, { share: 0.5, y: 9 }, { share: 0.62, y: 11.7 }, { share: 0.74, y: 14.5 }, { share: 0.86, y: 17.5 }, { share: 1, y: 21 }];
const WEST_RAKE: Rake = [{ share: 0, y: -0.3 }, { share: 0.13, y: 2.1 }, { share: 0.3, y: 5.7 }, { share: 0.48, y: 9.5 }, { share: 0.66, y: 13.5 }, { share: 0.83, y: 18 }, { share: 0.95, y: 21.3 }, { share: 1, y: 22 }];
const SIDE_OPENING = { wide: 3.6, aisleAbove: 2.3 } as const;
const EAST_OPENINGS = { floor: 9.3, depth: [0.526, 0.593], at: [242.5, 256.5, 270, 284, 297.7, 311.5, 324.7, 338.5, 352.5] } as const;
const WEST_OPENINGS = { floor: 9.9, depth: [0.543, 0.614], at: [241.2, 255.2, 269.2, 283.2, 296.2, 309.7, 323.7, 337.2, 350.7] } as const;
const EAST_CORNER: StandOpening = { along: 0.012, wide: 3, depth: [0, 0.14], floor: -0.95 };
const WEST_CORNER: StandOpening = { along: 0.978, wide: 5.4, depth: [0, 0.18], floor: -0.95 };
const PAD = "bronze";
const FRONT_STEPS = { depth: 1.4, top: -0.15, spans: [[236.5, 272], [319, 360.5]] } as const;
const EAST = outlineOf([[-1210.4, 231], [-1161.2, 231], [-1161.2, 360.5], [-1210.4, 360.5]]);
const WEST = outlineOf([[-1325.5, 230.4], [-1274.5, 230.4], [-1274.5, 361], [-1325.5, 361]]);

const NORTH_BACK = outlineOf([[-1320, 214], [-1275, 192.8], [-1214, 193], [-1164.5, 219]]);
const NORTH_END = 230.4;
const NORTH_DECKS = [
  { back: 2, front: 18.5, rake: [{ share: 0, y: 17.4 }, { share: 0.08, y: 18.6 }, { share: 0.1, y: 19.1 }, { share: 0.19, y: 19.1 }, { share: 0.21, y: 20.3 }, { share: 1, y: 30 }], foot: { front: 16.4, sides: 16.4 } },
  { back: 20, front: 24.6, rake: [{ share: 0, y: 11.1 }, { share: 1, y: 12.8 }], foot: { front: 9.8, sides: 9.8 } },
  { back: 25, front: 38.3, rake: [{ share: 0, y: 0.5 }, { share: 1, y: 5.3 }], foot: { front: FIELD, sides: FIELD } },
] as const;
const NORTH_OPENINGS = { along: [[11.5, 34], [19.5, 47.5], [19, 46]], out: 15, wide: 5, depth: [0.19, 0.31], floor: 19.1 } as const;
const NORTH_FACE = outlineOf([[-1322, 229.6], [-1322, 219.4], [-1320.2, 212.7], [-1275.3, 191.5], [-1213.7, 191.7], [-1165.6, 217], [-1161.4, 221.5], [-1161.4, 230]]);
const UPPER_CORNER = { peak: { x: -1165.4, z: 220.8 }, front: outlineOf([[-1182.6, 230.4], [-1172, 230.4]]), rake: [{ share: 0, y: 18.4 }, { share: 1, y: 30 }] } as const;
const PLATFORM_LEVEL = 19;
const PLATFORMS = [
  outlineOf([[-1165.6, 220.2], [-1165.6, 217], [-1161.4, 221.5], [-1161.4, 229.6], [-1172.4, 229.6]]),
  outlineOf([[-1318.4, 215.5], [-1309.5, 225.5], [-1302.5, 226], [-1303.5, 229.2], [-1322, 229.2], [-1322, 219.4], [-1320.2, 212.7]]),
] as const;
const SEAM_LEVEL = 16.6;
const SEAMS = [
  outlineOf([[-1161.4, 229.6], [-1161.4, 230.9], [-1184, 230.9], [-1184, 229.6]]),
  outlineOf([[-1300, 229.2], [-1300, 230.6], [-1322, 230.6], [-1322, 229.2]]),
] as const;
const NORTH_VOIDS = [
  { floor: 12.75, soffit: 16.4, back: 16, front: 20, lip: 18.5, wall: "curtainGlass" },
  { floor: 5.3, soffit: 9.8, back: 21, front: 25, lip: 24.6, wall: "bronze" },
] as const;

const LOWER_TOP = 6.9;
const LOWER_FOOT = -0.4;
const WEST_NOTCH = { inner: { x: -1267, z: 361 }, deep: { x: -1274.5, z: 370.5 }, outer: { x: -1281.5, z: 362.5 }, seam: { x: -1269.85, z: 373.1 }, level: 3.3 } as const;
const EAST_NOTCH = { inner: { x: -1217.5, z: 361 }, deep: { x: -1212, z: 371 }, outer: { x: -1204.5, z: 363 }, seam: { x: -1217.2, z: 373.8 }, level: 4 } as const;
const SOUTH_LOWER = {
  front: [WEST_NOTCH.outer, WEST_NOTCH.deep, WEST_NOTCH.inner, EAST_NOTCH.inner, EAST_NOTCH.deep, EAST_NOTCH.outer],
  back: outlineOf([[-1292.5, 369.5], [-1284.5, 379], [-1273.5, 385], [-1217, 385], [-1206, 379], [-1198.5, 369.5]]),
  aisles: [-1251.3, -1236.2, -1221],
} as const;
const TUNNEL = { wide: 5.6, top: 1.9 } as const;
const SOUTH_UPPER = {
  front: outlineOf([[-1293.5, 377.8], [-1287.5, 383.5], [-1275, 389.8], [-1216, 390.2], [-1202.4, 385.8], [-1195.3, 379.2]]),
  back: outlineOf([[-1316.5, 395.2], [-1307.5, 406.6], [-1281.5, 419.6], [-1209.5, 419.9], [-1183.5, 407.2], [-1174.5, 396.6]]),
  rake: [{ share: 0, y: 9.6 }, { share: 1, y: 20.6 }],
  openings: [[], [0.57], [0.18, 0.42, 0.67, 0.9], [0.68], []],
} as const;
const UPPER_OPENING = { wide: 5.6, depth: [0, 0.21], floor: 7.9 } as const;
const SOUTH_WALL = outlineOf([[-1173.6, 396.7], [-1183, 408], [-1209.2, 421], [-1281.8, 421], [-1308, 407.6], [-1317.6, 395.2]]);

const PORTAL = { x: -1243.5, face: 422.4, wide: 17, floor: 7.9, springing: 13.2, radius: 1.35, spacing: 5.4, top: 23.6, panelFrom: 20.9 } as const;
const PIER = { wide: 7, top: 24.4, front: 0.9 } as const;
const PORTAL_FRAME = facadeFrame({ x: PORTAL.x + PORTAL.wide / 2, z: PORTAL.face }, { x: PORTAL.x - PORTAL.wide / 2, z: PORTAL.face });
const BOARD_STEPS = [[41, 25.2, 37], [31, 37, 39], [20, 39, 40.2], [8, 40.2, 42]] as const;
const BOARD_RIB = { wide: 6.8, high: 0.6 } as const;
const SOUTH_BOARD = facadeFrame({ x: PORTAL.x + 20.5, z: 421.6 }, { x: PORTAL.x - 20.5, z: 421.6 });
const NORTH_BOARD = facadeFrame({ x: -1262, z: 194 }, { x: -1221.5, z: 194 });

const deckRing = (front: readonly PlanPoint[], back: readonly PlanPoint[]): Ring => [...front, ...[...back].reverse()].map(({ x, z }) => [x, z] as const);
const plainRing = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
const northRing: Ring = [[-1320, 214], [-1275, 191.4], [-1214, 191.4], [-1168, 216], [-1174, 230.4], [-1210, 230.4], [-1222, 231.4], [-1267, 231.4], [-1279, 230.4], [-1314, 230.4]];
export const kinnickWalls: readonly Ring[] = [plainRing(EAST), plainRing(WEST), northRing, ...PLATFORMS.map(plainRing), deckRing(SOUTH_LOWER.front, SOUTH_LOWER.back), deckRing(SOUTH_UPPER.front, SOUTH_WALL.toReversed()), PRESS_BOX_WALL, ...FENCE_WALLS, ...SOUTH_GATE_WALLS];

export const KINNICK_SIGNS: readonly Sign[] = [
  { width: 13, height: 2, color: "#8b7f6a", lines: [{ text: "KINNICK STADIUM", font: "500 112px Georgia, 'Times New Roman', serif", baseline: 116 }], matrix: placedIn(PORTAL_FRAME, PORTAL.wide / 2, (PORTAL.panelFrom + PORTAL.top) / 2, 0.14) },
  ...[-PIER.wide / 2, PORTAL.wide + PIER.wide / 2].map((x): Sign => ({
    width: 3, height: 6.4, color: "#6f6656", background: "#d3c7ae",
    lines: [{ text: "IOWA", font: "600 250px Georgia, 'Times New Roman', serif", baseline: 420 }, { text: "HAWKEYES", font: "600 170px Georgia, 'Times New Roman', serif", baseline: 1960 }],
    matrix: placedIn(PORTAL_FRAME, x, 15.6, PIER.front + 0.05),
  })),
  ...PRESS_BOX_SIGNS,
];

export function buildKinnick(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addSideStands(kit);
  addNorthStand(kit);
  addSouthStand(kit);
  addSouthPortal(kit);
  addBoards(kit);
  addPressBox(kit);
  addKinnickGrounds(kit);
  addSouthGate(kit);
  return kit.build();
}

type SideOpenings = Readonly<{ floor: number; depth: readonly [number, number]; at: readonly number[] }>;

function openingsAlong([from, to]: Edge, { floor, depth, at }: SideOpenings): Pick<SeatingBlock, "openings" | "aisles"> {
  const length = to.z - from.z;
  const along = at.map((z) => (z - from.z) / length);
  const above = SIDE_OPENING.aisleAbove / Math.abs(length);
  return { openings: along.map((share) => ({ along: share, wide: SIDE_OPENING.wide, depth, floor })), aisles: (rowDepth) => (rowDepth < depth[1] ? along : along.map((share) => share - above)) };
}

const withCorner = ({ openings = [], ...rest }: Pick<SeatingBlock, "openings" | "aisles">, corner: StandOpening): Pick<SeatingBlock, "openings" | "aisles"> => ({ ...rest, openings: [...openings, corner] });

function addSideStands(kit: Kit): void {
  const foot = { front: FIELD, sides: FIELD } as const;
  const [a, b, c, d] = EAST as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  addSeating(kit, { front: [a, d], back: [b, c], profile: EAST_RAKE, foot, brick: BRICK, face: PAD, walls: [true, true], ...withCorner(openingsAlong([a, d], EAST_OPENINGS), EAST_CORNER) });
  addEastFacade(kit);
  const [e, f, g, h] = WEST as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  addSeating(kit, { front: [g, f], back: [h, e], profile: WEST_RAKE, foot, brick: BRICK, face: PAD, walls: [true, true], ...withCorner(openingsAlong([g, f], WEST_OPENINGS), WEST_CORNER) });
  const { depth, top, spans } = FRONT_STEPS;
  for (const [from, to] of spans) for (const [west, east] of [[g.x, g.x + depth], [a.x - depth, a.x]] as const) kit.add(PAD, boxBetween([west, FIELD, from], [east, top, to]));
  addBrickWall(kit, [h, e]);
}

function northOpenings([from, to]: Edge, side: number): Pick<SeatingBlock, "openings" | "aisles"> {
  const { along, out, wide, depth, floor } = NORTH_OPENINGS;
  const [start, end] = [requirePresent(NORTH_BACK[side], "north wall start"), requirePresent(NORTH_BACK[side + 1], "north wall end")];
  const wall = Math.hypot(end.x - start.x, end.z - start.z);
  const [toX, toZ] = [(end.x - start.x) / wall, (end.z - start.z) / wall];
  const front = Math.hypot(to.x - from.x, to.z - from.z);
  const shares = requirePresent(along[side], "openings of this side").map((meters) => {
    const spot = { x: start.x + toX * meters - toZ * out, z: start.z + toZ * meters + toX * out };
    return ((spot.x - from.x) * (to.x - from.x) + (spot.z - from.z) * (to.z - from.z)) / front ** 2;
  });
  return { openings: shares.map((share) => ({ along: share, wide, depth, floor })), aisles: () => shares };
}

function addNorthStand(kit: Kit): void {
  NORTH_DECKS.forEach(({ back, front, rake, foot }, level) => {
    const decks = decksAlong(NORTH_BACK, { back, front });
    decks.forEach((deck, index) => {
      const isWing = index !== 1;
      const edges = isWing ? { front: clippedSouthOf(deck.front, NORTH_END), back: clippedSouthOf(deck.back, NORTH_END) } : deck;
      addSeating(kit, { ...edges, profile: rake, foot, brick: "concrete", face: level === NORTH_DECKS.length - 1 ? PAD : "precast", walls: [index === 0, index === decks.length - 1 && level !== 0], ...(level === 0 ? northOpenings(edges.front, index) : {}) });
    });
  });
  for (const space of NORTH_VOIDS) addVoid(kit, space);
  addWall(kit, { path: offsetPath(NORTH_BACK, false, -1.9), closed: false, bottom: WALL_TOP - 0.3, top: 31, material: "fin" });
  kit.add("concrete", sweepGeometry({ path: NORTH_BACK, closed: false, profile: [{ out: 1.3, y: WALL_TOP - 0.2 }, { out: -1.9, y: WALL_TOP - 0.2 }] }));
  addNorthFacade(kit, NORTH_FACE);
  addUpperCorner(kit);
  addFlags(kit, { path: offsetPath(NORTH_BACK, false, -1.9), foot: 30.6, from: 30, perSide: 5 });
  for (const outline of SEAMS) addPlane(kit, { outline, height: SEAM_LEVEL, material: "concrete", facing: "up" });
  for (const outline of PLATFORMS) addPlane(kit, { outline, height: PLATFORM_LEVEL, material: "concrete", facing: "up" });
}

function addVoid(kit: Kit, { floor, soffit, back, front, lip, wall }: (typeof NORTH_VOIDS)[number]): void {
  const [floors, soffits] = [front, lip].map((ahead) => decksAlong(NORTH_BACK, { back, front: ahead }));
  requirePresent(floors, "floors under the deck").forEach((deck, index) => {
    const cut = (edge: Edge): Edge => (index === 1 ? edge : clippedSouthOf(edge, NORTH_END));
    const over = cut(requirePresent(soffits?.[index], "soffit over the floor").front);
    const [inner, outer] = [cut(deck.back), cut(deck.front)];
    addPlane(kit, { outline: [...inner, outer[1], outer[0]], height: floor, material: "concrete", facing: "up" });
    addPlane(kit, { outline: [...inner, over[1], over[0]], height: soffit, material: "bronze", facing: "down" });
    addWall(kit, { path: [inner[1], inner[0]], closed: false, bottom: floor, top: soffit, material: wall });
  });
}

function addUpperCorner(kit: Kit): void {
  const { peak, front, rake } = UPPER_CORNER;
  const [from, to] = [requirePresent(front[0], "corner start"), requirePresent(front[1], "corner end")];
  addSeating(kit, { front: [from, to], back: [peak, peak], profile: rake, foot: { front: 16.4, sides: 16.4 }, brick: "concrete", face: "precast", walls: [false, true] });
}

function addSouthStand(kit: Kit): void {
  addSouthLower(kit);
  const { front, back, rake, openings } = SOUTH_UPPER;
  front.slice(1).forEach((to, index) => {
    const along = requirePresent(openings[index], "openings of the block");
    addSeating(kit, {
      front: [requirePresent(front[index], "front corner"), to],
      back: [requirePresent(back[index], "back corner"), requirePresent(back[index + 1], "back corner")],
      profile: rake, foot: { front: GROUND, sides: GROUND }, brick: BRICK, face: "concrete", walls: [index === 0, index === front.length - 2],
      openings: along.map((share) => ({ along: share, ...UPPER_OPENING })), aisles: () => (along.length === 0 ? [0.5] : along), parapet: 0.35,
    });
  });
  addBrickWall(kit, SOUTH_WALL);
  addSouthWindows(kit);
  addFlags(kit, { path: SOUTH_WALL, foot: WALL_TOP - 0.2, from: 27, perSide: 6 });
}

function addSouthLower(kit: Kit): void {
  const [w0, w1, w2, e2, e1, e0] = SOUTH_LOWER.back as [PlanPoint, PlanPoint, PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  const [west, east] = [WEST_NOTCH, EAST_NOTCH];
  const rakeOf = (from: number, to: number): Rake => [{ share: 0, y: from }, { share: 1, y: to }];
  const shared = { foot: { front: FIELD, sides: FIELD }, brick: "concrete", face: "concrete" } as const;
  const width = east.inner.x - west.inner.x;
  addSeating(kit, { ...shared, front: [west.inner, east.inner], back: [w2, e2], profile: rakeOf(LOWER_FOOT, LOWER_TOP), walls: [false, false], aisles: () => SOUTH_LOWER.aisles.map((x) => (x - west.inner.x) / width) });
  addSeating(kit, { ...shared, front: [west.inner, west.inner], back: [west.deep, west.seam], profile: rakeOf(LOWER_FOOT, west.level), walls: [true, false] });
  addSeating(kit, { ...shared, front: [west.deep, west.seam], back: [w1, w2], profile: rakeOf(west.level, LOWER_TOP), walls: [false, false] });
  addSeating(kit, { ...shared, front: [west.outer, west.deep], back: [w0, w1], profile: rakeOf(west.level, LOWER_TOP), walls: [true, false] });
  addSeating(kit, { ...shared, front: [east.inner, east.inner], back: [east.seam, east.deep], profile: rakeOf(LOWER_FOOT, east.level), walls: [false, true] });
  addSeating(kit, { ...shared, front: [east.seam, east.deep], back: [e2, e1], profile: rakeOf(east.level, LOWER_TOP), walls: [false, false] });
  addSeating(kit, { ...shared, front: [east.deep, east.outer], back: [e1, e0], profile: rakeOf(east.level, LOWER_TOP), walls: [false, true] });
  for (const [from, to] of [[west.deep, west.outer], [east.outer, east.deep]] as const) {
    const frame = facadeFrame(from, to);
    addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: FIELD, top: TUNNEL.top, width: TUNNEL.wide, back: -0.1, front: 0.05 });
  }
}

const WINDOW = { wide: 2.6, bottom: 13, top: 16.6, mullion: 0.7 } as const;
const SOUTH_WINDOWS = [[0.5], [0.2, 0.5, 0.8], [0.108, 0.207, 0.793, 0.892], [0.2, 0.5, 0.8], [0.5]] as const;

function addSouthWindows(kit: Kit): void {
  SOUTH_WALL.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(SOUTH_WALL[index], "wall corner"), to);
    for (const share of requirePresent(SOUTH_WINDOWS[index], "windows of the wall")) {
      const x = frame.width * share;
      const { wide, bottom, top, mullion } = WINDOW;
      for (const [left, right] of [[x - wide / 2, x - mullion / 2], [x + mullion / 2, x + wide / 2]] as const) addFramedWindow(kit, frame, { left, right, bottom, top, panes: 1 });
      addBox(kit, frame, "precast", { x, bottom: bottom - 1.2, top, width: mullion, back: 0, front: 0.12 });
    }
  });
}

const FLAG = { step: 8.8, pole: 7, wide: 1.9, high: 1.1 } as const;
type FlagRow = Readonly<{ path: readonly PlanPoint[]; foot: number; from: number; perSide: number }>;

function addFlags(kit: Kit, { path, foot, from, perSide }: FlagRow): void {
  const { step, pole, wide, high } = FLAG;
  const top = foot + pole;
  const wall = path.slice(1).map((to, index) => facadeFrame(requirePresent(path[index], "wall corner"), to));
  const total = wall.reduce((sum, { width }) => sum + width, 0);
  for (const side of [-1, 1]) for (let index = 0; index < perSide; index++) {
    const { frame, x } = placeAlong(wall, total / 2 + side * (from + index * step));
    addBox(kit, frame, "steel", { x, bottom: foot, top, width: 0.12, back: -0.36, front: -0.24 });
    addBox(kit, frame, index % 2 === 0 ? "bronze" : "goldPanel", { x: x + wide / 2, bottom: top - high - 0.1, top: top - 0.1, width: wide, back: -0.32, front: -0.28 });
  }
}

function placeAlong(wall: readonly FacadeFrame[], along: number): Readonly<{ frame: FacadeFrame; x: number }> {
  const [first, ...rest] = wall;
  const frame = requirePresent(first, "wall under the flag");
  return along <= frame.width || rest.length === 0 ? { frame, x: Math.min(along, frame.width) } : placeAlong(rest, along - frame.width);
}

function addSouthPortal(kit: Kit): void {
  const arches = [-1, 0, 1].map((side) => ({ x: PORTAL.wide / 2 + side * PORTAL.spacing, floor: PORTAL.floor, springing: PORTAL.springing, radius: PORTAL.radius }));
  kit.add(BRICK, archedWall({ width: PORTAL.wide, bottom: GROUND, top: PORTAL.top, depth: 1.1, arches }), placedIn(PORTAL_FRAME, 0, 0, -1.1));
  addBox(kit, PORTAL_FRAME, "bronze", { x: PORTAL.wide / 2, bottom: GROUND, top: PORTAL.panelFrom, width: PORTAL.wide, back: -1.3, front: -1 });
  addBox(kit, PORTAL_FRAME, "precast", { x: PORTAL.wide / 2, bottom: PORTAL.panelFrom, top: PORTAL.top, width: PORTAL.wide, back: -0.2, front: 0.1 });
  for (const x of [-PIER.wide / 2, PORTAL.wide + PIER.wide / 2]) {
    addBox(kit, PORTAL_FRAME, BRICK, { x, bottom: GROUND, top: PIER.top, width: PIER.wide, back: -1.4, front: PIER.front });
    for (const [bottom, top] of [[GROUND, 8.8], [19.3, 19.75], [PIER.top - 0.35, PIER.top + 0.05]] as const) addBox(kit, PORTAL_FRAME, "precast", { x, bottom, top, width: PIER.wide + 0.3, back: -1.4, front: PIER.front + 0.15 });
  }
}

function addBoards(kit: Kit): void {
  for (const [width, bottom, top] of BOARD_STEPS) {
    addBox(kit, SOUTH_BOARD, "paleMetal", { x: SOUTH_BOARD.width / 2, bottom, top, width, back: -1.7, front: 0 });
    addPanelJoints(kit, SOUTH_BOARD, { left: (SOUTH_BOARD.width - width) / 2, right: (SOUTH_BOARD.width + width) / 2, bottom, top, panel: BOARD_RIB });
  }
  addBox(kit, SOUTH_BOARD, "bronze", { x: SOUTH_BOARD.width / 2, bottom: 26, top: 36.2, width: 38.6, back: -1.78, front: -1.7 });
  for (let post = 0; post <= 6; post++) addBox(kit, SOUTH_BOARD, "steel", { x: 2 + (post * (SOUTH_BOARD.width - 4)) / 6, bottom: 20, top: 25.2, width: 0.45, back: -1.2, front: -0.7 });
  addBox(kit, NORTH_BOARD, "lightMetal", { x: NORTH_BOARD.width / 2, bottom: 28.6, top: 31.2, width: NORTH_BOARD.width - 0.6, back: -2.3, front: -0.1 });
  addBox(kit, NORTH_BOARD, "paleMetal", { x: NORTH_BOARD.width / 2, bottom: 31.2, top: 44.2, width: NORTH_BOARD.width, back: -2.4, front: 0 });
  addBox(kit, NORTH_BOARD, "bronze", { x: NORTH_BOARD.width / 2, bottom: 32, top: 43.4, width: NORTH_BOARD.width - 1.6, back: -2.48, front: -2.4 });
  for (let post = 0; post <= 6; post++) addBox(kit, NORTH_BOARD, "steel", { x: 2 + (post * (NORTH_BOARD.width - 4)) / 6, bottom: 22, top: 31.2, width: 0.5, back: -1, front: -0.4 });
}
