import { requirePresent } from "../../../src/invariant";
import type { BufferGeometry } from "three";
import { addBand, addGlassRibbon, addPlane, addWall } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import type { FramedWindow } from "../../../src/architecture/framedWindow";
import { addGabledShed, addPanelSeams, shedCorners } from "../../../src/architecture/gabledShed";
import type { GabledShed } from "../../../src/architecture/gabledShed";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const HANSEN_ID = 314166279;

const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const FOOT = 6;
const FLOOR = 9.15;
const PARAPET = 19.7;

const METAL_SKIN = { base: "precast", middle: "concrete", band: "paleChannelGlass" } as const;
const FIELD_HOUSE: GabledShed = {
  corner: { x: -1607.3, z: 87.7 }, along: { x: 0.713, z: 0.7011 }, length: 124.8, width: 68.1, heights: { foot: FOOT, base: 9.6, band: 18.7, eaves: 22.8, ridge: 32 }, vents: 4, columnSpacing: 8.3, seamSpacing: 1.2, skin: METAL_SKIN,
};
const EAST_WING = outlineOf([[-1563.4, 132.3], [-1544.2, 121.3], [-1472, 256.9], [-1484.6, 263.6], [-1527, 184], [-1519.5, 175]]);
const WEST_WING = outlineOf([[-1563.3, 220.9], [-1537, 193.4], [-1487.2, 291.3], [-1494.75, 289.9]]);
const SPINE = outlineOf([[-1537, 193.4], [-1527, 184], [-1484.6, 263.6], [-1498.8, 270.4]]);
const CORNER = outlineOf([[-1487.5, 292], [-1459.8, 278.5], [-1455.4, 286.2], [-1482, 300]]);
const LOBBY = outlineOf([[-1498.5, 270.4], [-1473.7, 257.9], [-1461.4, 279.3], [-1487.5, 292]]);
const LOBBY_ROOF = outlineOf([[-1498.7, 269.8], [-1470.2, 255.4], [-1457.9, 278.4], [-1486.4, 293]]);
const LEVELS = { deck: 13.1, lobbyRoof: { bottom: 21.5, top: 22.35 }, spine: { sill: 19, bottom: 22, top: 22.55 }, wingRoof: 19.1 } as const;

export const hansenWalls: readonly Ring[] = [shedCorners(FIELD_HOUSE), EAST_WING, WEST_WING, SPINE, CORNER, LOBBY].map((outline) => outline.map(({ x, z }) => [x, z] as const));

const sideOf = (outline: Outline, from: number): FacadeFrame => {
  const [start = { x: 0, z: 0 }, end = start] = [outline[from], outline[(from + 1) % outline.length]];
  return facadeFrame(start, end);
};
const EAST_FACE = sideOf(EAST_WING, 1);
const LOBBY_FACE = sideOf(LOBBY, 1);
export const HANSEN_LETTERS = placedIn(LOBBY_FACE, LOBBY_FACE.width / 2, LEVELS.deck + 1.25, 0.2);

const HIGH = { bottom: 15.1, top: 17.3 } as const;
const DEEP = { bottom: 12.35, top: 17.3, screens: [[13.3, 14.9]] } as const;
const TALL = { bottom: FLOOR + 0.1, top: 17.3, screens: [[FLOOR + 0.1, 14.9]] } as const;
const LOUVERS = { ...HIGH, glass: "bronze" } as const;
const JOINTS = Array.from({ length: 20 }, (_, index) => 3.6 + index * 7.7);
const bayAfter = (joint: number): Readonly<{ left: number; right: number; panes: number }> => ({ left: (JOINTS[joint] ?? 0) + 0.65, right: (JOINTS[joint] ?? 0) + 7.05, panes: 6 });
const EAST_WINDOWS: readonly FramedWindow[] = [
  { left: 1.7, right: 3, ...HIGH, panes: 1 },
  ...[0, 1, 2, 3].map((joint) => ({ ...bayAfter(joint), ...HIGH })),
  { left: 35.1, right: 38.7, ...HIGH, panes: 3 },
  ...[5, 6, 7, 8].map((joint) => ({ ...bayAfter(joint), ...DEEP })),
  { ...bayAfter(9), ...TALL },
  { left: 81.2, right: 83, ...TALL, panes: 2 },
  { left: 100.8, right: 103.1, ...LOUVERS, panes: 1 },
  ...[13, 14].map((joint) => ({ ...bayAfter(joint), ...LOUVERS })),
  { left: 120.1, right: 122.4, ...LOUVERS, panes: 1 },
];
const SIDE_DOORS = [{ x: 76.2, width: 2.3 }, { x: 82.1, width: 1.7 }] as const;
const DOOR_HEAD = 11.7;
const SLOT_FOOT = FLOOR + 0.35;
const SLOT = { wide: 0.42, high: 2.5, light: 0.1 } as const;

export function buildHansen(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addGabledShed(kit, FIELD_HOUSE);
  for (const outline of [EAST_WING, CORNER]) addBrickBlock(kit, outline);
  addSpine(kit);
  addEastFace(kit);
  addCornerWindow(kit);
  addSouthNiche(kit);
  addWestWing(kit);
  addStairBlock(kit);
  addNorthLink(kit);
  addShedLouvers(kit);
  addLobby(kit);
  return kit.build();
}

function addBrickBlock(kit: Kit, outline: Outline): void {
  addWall(kit, { path: outline, closed: true, bottom: FOOT, top: PARAPET - 0.22, material: "redBrick" });
  kit.add("precast", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: PARAPET - 0.22 }, { out: 0.07, y: PARAPET - 0.22 }, { out: 0.07, y: PARAPET }, { out: -0.35, y: PARAPET }, { out: -0.35, y: LEVELS.wingRoof }] }));
  kit.add("precast", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0.05, y: FOOT }, { out: 0.05, y: FLOOR + 0.35 }, { out: 0, y: FLOOR + 0.35 }] }));
  addPlane(kit, { outline, height: LEVELS.wingRoof, material: "roof", facing: "up" });
}

function addSpine(kit: Kit): void {
  const { sill, bottom, top } = LEVELS.spine;
  addWall(kit, { path: SPINE, closed: true, bottom: sill, top: bottom, material: "curtainGlass" });
  addBand(kit, { outline: SPINE, bottom, top, edge: "lightMetal", underside: "lightMetal" });
}

function addEastFace(kit: Kit): void {
  for (const window of EAST_WINDOWS) addFramedWindow(kit, EAST_FACE, window);
  for (const { x, width } of SIDE_DOORS) {
    addBox(kit, EAST_FACE, "bronze", { x, bottom: FLOOR, top: DOOR_HEAD, width, back: 0, front: 0.13 });
    for (const side of [-1, 1]) addBox(kit, EAST_FACE, "frostedGlass", { x: x + (side * width) / 4, bottom: FLOOR + 0.25, top: DOOR_HEAD - 0.45, width: width / 2 - 0.3, back: 0.13, front: 0.15 });
  }
  for (const x of JOINTS) {
    addBox(kit, EAST_FACE, "brownBrick", { x, bottom: SLOT_FOOT, top: PARAPET - 0.25, width: SLOT.wide / 3, back: 0, front: 0.015 });
    addBox(kit, EAST_FACE, "brownBrick", { x, bottom: SLOT_FOOT, top: SLOT_FOOT + SLOT.high, width: SLOT.wide, back: 0, front: 0.02 });
    addBox(kit, EAST_FACE, "litInterior", { x, bottom: SLOT_FOOT + SLOT.high - SLOT.light, top: SLOT_FOOT + SLOT.high, width: SLOT.wide - 0.06, back: 0.02, front: 0.04 });
  }
}

function addCornerWindow(kit: Kit): void {
  const [east, south] = [sideOf(CORNER, 1), sideOf(CORNER, 2)];
  const [bottom, top] = [15.35, 17.2];
  addFramedWindow(kit, east, { left: 0.05, right: 6.2, bottom, top, panes: 6 });
  addFramedWindow(kit, south, { left: south.width - 2.6, right: south.width - 0.05, bottom, top, panes: 4 });
}

const NICHE = { left: 6.5, right: 21.4, bottom: 11.85, top: 17.45, head: 16.05, plaque: 18.3, deep: 0.55 } as const;

function addSouthNiche(kit: Kit): void {
  const south = sideOf(CORNER, 2);
  const { left, right, bottom, top, head, plaque, deep } = NICHE;
  const across = { x: (left + right) / 2, width: right - left };
  addBox(kit, south, "precast", { ...across, bottom: head, top, back: 0, front: deep });
  addBox(kit, south, "precast", { ...across, bottom, top: bottom + 0.18, back: 0, front: deep });
  addBox(kit, south, "precast", { x: left + 0.15, width: 0.3, bottom, top: head, back: 0, front: deep });
  addBox(kit, south, "precast", { x: (plaque + right) / 2, width: right - plaque, bottom, top: head, back: 0, front: deep });
  addBox(kit, south, "panel", { x: (plaque + right) / 2, width: right - plaque - 0.6, bottom: bottom + 0.5, top: head - 0.3, back: deep, front: deep + 0.05 });
  addFramedWindow(kit, south, { left: left + 0.6, right: plaque - 0.3, bottom: bottom + 0.3, top: head - 0.1, panes: 9 });
}

const WEST = { band: 14.2, upper: 17.4, top: 19.7, bay: 7.75, lastColumn: 91.9, under: 12.75 } as const;
const WEST_LOWER = outlineOf([[-1563.3, 220.9], [-1537, 193.4], [-1491.4, 285], [-1498.5, 286.1]]);
const WEST_DOORS = [{ x: 18.3, width: 2 }, { x: 79.6, width: 2.2 }, { x: 88.8, width: 1.3 }] as const;

function addWestWing(kit: Kit): void {
  addWall(kit, { path: WEST_LOWER, closed: true, bottom: FOOT, top: WEST.under + 0.05, material: "concrete" });
  addWall(kit, { path: WEST_WING, closed: true, bottom: WEST.under, top: WEST.top, material: "concrete" });
  addPlane(kit, { outline: WEST_WING, height: WEST.under + 0.02, material: "panel", facing: "down" });
  addPlane(kit, { outline: WEST_WING, height: LEVELS.wingRoof + 0.4, material: "roof", facing: "up" });
  const face = sideOf(WEST_WING, 3);
  addBox(kit, face, "fin", { x: face.width / 2, bottom: WEST.top - 0.3, top: WEST.top + 0.05, width: face.width, back: -0.3, front: 0.3 });
  addBox(kit, face, "precast", { x: WEST.lastColumn / 2, bottom: FOOT, top: FLOOR + 0.35, width: WEST.lastColumn, back: 0, front: 0.05 });
  addPanelSeams(kit, face, { bottom: WEST.under, top: WEST.top - 0.3, spacing: 1.2 });
  addPanelSeams(kit, sideOf(WEST_LOWER, 3), { bottom: FLOOR, top: WEST.under, spacing: 1.2 });
  const columns = Array.from({ length: 12 }, (_, index) => WEST.lastColumn - index * WEST.bay);
  for (const x of columns) addBox(kit, face, "lightMetal", { x, bottom: FLOOR, top: WEST.top - 0.3, width: 0.24, back: 0, front: 0.3 });
  columns.slice(4).forEach((right, index) => {
    const left = Math.max(0.2, right - WEST.bay);
    const pane = { x: (left + right) / 2, bottom: WEST.band, top: WEST.upper, width: right - left - 0.3 };
    addBox(kit, face, index === 0 ? "bronze" : "steel", { ...pane, bottom: WEST.band - 0.08, top: WEST.upper + 0.08, width: pane.width + 0.1, back: 0, front: 0.03 });
    if (index !== 0) return addBox(kit, face, "paleChannelGlass", { ...pane, back: 0.03, front: 0.05 });
    return addCurtain(kit, face, { left, right, bottom: WEST.band, top: WEST.upper, columns: 6, rows: 1 });
  });
  for (const { x, width } of WEST_DOORS) addMetalDoor(kit, face, { x, width });
}

function addMetalDoor(kit: Kit, face: FacadeFrame, { x, width }: Readonly<{ x: number; width: number }>): void {
  addBox(kit, face, "door", { x, bottom: FLOOR, top: FLOOR + 3.1, width: width + 0.16, back: 0, front: 0.08 });
  addBox(kit, face, "lightMetal", { x, bottom: FLOOR, top: FLOOR + 2.45, width, back: 0.08, front: 0.12 });
  addBox(kit, face, "lightMetal", { x, bottom: FLOOR + 2.5, top: FLOOR + 3.02, width, back: 0.08, front: 0.12 });
  if (width > 1.5) addBox(kit, face, "door", { x, bottom: FLOOR, top: FLOOR + 2.45, width: 0.03, back: 0.12, front: 0.13 });
}

const STAIR_BLOCK = outlineOf([[-1493.4, 285.8], [-1484, 281.5], [-1480, 288.4], [-1488.4, 292.4]]);
const STAIR_LOUVERS = [{ x: 1.8, bottom: 20, width: 2.4, height: 1.2 }, { x: 3.4, bottom: 16.3, width: 1.6, height: 0.6 }, { x: 3, bottom: 12, width: 3.6, height: 0.6 }] as const;

function addStairBlock(kit: Kit): void {
  addWall(kit, { path: STAIR_BLOCK, closed: true, bottom: FOOT, top: LEVELS.lobbyRoof.bottom, material: "paleMetal" });
  const face = sideOf(STAIR_BLOCK, 3);
  for (const { x, bottom, width, height } of STAIR_LOUVERS) addSlats(kit, face, { x, bottom, width, height });
}

function addSlats(kit: Kit, face: FacadeFrame, { x, bottom, width, height }: Readonly<{ x: number; bottom: number; width: number; height: number }>): void {
  addBox(kit, face, "bronze", { x, bottom, top: bottom + height, width, back: 0, front: 0.04 });
  for (let level = bottom; level < bottom + height; level += 0.2) addBox(kit, face, "fin", { x, bottom: level, top: level + 0.06, width, back: 0.04, front: 0.1 });
}

const LINK = { brickEnd: 6.3, grilleEnd: 10.7, metalEnd: 17.8, doorIn: 1.1 } as const;

function addNorthLink(kit: Kit): void {
  const face = sideOf(EAST_WING, 0);
  const { brickEnd, grilleEnd, metalEnd } = LINK;
  const spread = (from: number, to: number) => ({ x: (from + to) / 2, width: to - from });
  addBox(kit, face, "concrete", { ...spread(brickEnd, face.width), bottom: FOOT, top: PARAPET - 0.1, back: 0, front: 0.05 });
  for (const [from, to, low] of [[brickEnd, grilleEnd, 13.3], [metalEnd, face.width - 0.2, 13.3]] as const) {
    addCurtain(kit, face, { left: from, right: to, bottom: low, top: PARAPET - 0.3, columns: 5, rows: 8, glass: "bronze", frameMaterial: "bronze" });
    addBox(kit, face, "bronze", { ...spread(from, to), bottom: FLOOR, top: low, back: 0.05, front: 0.09 });
    addGlassDoors(kit, face, { x: from + LINK.doorIn, floor: FLOOR });
  }
}

const SHED_LOUVER = { bottom: 10.9, width: 5, height: 0.75 } as const;

function addShedLouvers(kit: Kit): void {
  const corners = shedCorners(FIELD_HOUSE);
  const face = sideOf(corners, 0);
  const bay = face.width / Math.round(face.width / 8.3);
  for (let x = bay / 2; x < face.width; x += bay) addSlats(kit, face, { x, ...SHED_LOUVER });
  const west = sideOf(corners, 2);
  for (const share of [0.45, 0.7]) addSlats(kit, west, { x: (Math.round((share * west.width) / bay) + 0.5) * bay, bottom: 11, width: 6, height: 1 });
}

function addLobby(kit: Kit): void {
  const { deck, lobbyRoof, wingRoof } = LEVELS;
  const { width } = LOBBY_FACE;
  addPlane(kit, { outline: LOBBY, height: FLOOR, material: "concrete", facing: "up" });
  addPlane(kit, { outline: LOBBY, height: deck, material: "panel", facing: "up" });
  addWall(kit, { path: LOBBY.slice(1, 3), closed: false, bottom: FOOT, top: FLOOR, material: "concrete" });
  addCurtain(kit, LOBBY_FACE, { left: 0, right: width, bottom: deck, top: lobbyRoof.bottom, columns: 18, rows: 4, frameMaterial: "bronze" });
  for (const path of [LOBBY.slice(0, 2), LOBBY.slice(2, 4)]) addGlassRibbon(kit, { path, bottom: wingRoof, top: lobbyRoof.bottom, bay: 1.8 });
  addWall(kit, { path: [requirePresent(LOBBY[3], "lobby corner"), requirePresent(LOBBY[0], "lobby corner")], closed: false, bottom: wingRoof, top: lobbyRoof.bottom, material: "paleMetal" });
  addBand(kit, { outline: LOBBY_ROOF, ...lobbyRoof, edge: "lightMetal", underside: "panel" });
  addBox(kit, LOBBY_FACE, "lightMetal", { x: width / 2, bottom: deck - 0.3, top: deck + 0.05, width, back: -0.2, front: 0.9 });
  addCurtain(kit, LOBBY_FACE, { left: 5.4, right: width, bottom: FLOOR, top: deck - 0.3, columns: 15, rows: 1, glass: "interior" });
  addBox(kit, LOBBY_FACE, "bronze", { x: 2.7, bottom: FLOOR, top: deck - 0.3, width: 5.4, back: 0, front: 0.16 });
  addGlassDoors(kit, LOBBY_FACE, { x: 2.7, floor: FLOOR });
}

const BED = { rows: [{ out: 1.5, height: 0.95 }, { out: 2.7, height: 0.8 }, { out: 3.8, height: 0.6 }], spacing: 1.25, stagger: 0.4 } as const;

function plantsAlong(from: PlanPoint, to: PlanPoint) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  return BED.rows.flatMap(({ out, height }, row) =>
    Array.from({ length: Math.floor(length / BED.spacing) }, (_, index) => {
      const distance = (index + 0.5) * BED.spacing + (row % 2) * BED.stagger;
      return { x: from.x + along.x * distance + along.z * out, z: from.z + along.z * distance - along.x * out, height: height * (0.85 + ((index * 7 + row) % 4) * 0.1), crownRadius: 0.62 + ((index * 5 + row) % 3) * 0.08, species: "shrub" as const };
    }),
  );
}

const SOUTH_EAST = { x: -1455.4, z: 286.2 };
export const hansenPlants = [...plantsAlong(SOUTH_EAST, { x: -1482, z: 300 }), ...plantsAlong({ x: -1458.4, z: 280.9 }, SOUTH_EAST)];
