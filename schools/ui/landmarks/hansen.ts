import type { BufferGeometry } from "three";
import { addBand, addGlassRibbon, addPlane, addWall } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import type { FramedWindow } from "../../../src/architecture/framedWindow";
import { addGabledShed, shedCorners } from "../../../src/architecture/gabledShed";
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

const FIELD_HOUSE: GabledShed = {
  corner: { x: -1607.3, z: 87.7 }, along: { x: 0.713, z: 0.7011 }, length: 124.8, width: 68.1, heights: { foot: FOOT, base: 11.5, band: 18.6, eaves: 22.8, ridge: 32 }, vents: 4,
};
const EAST_WING = outlineOf([[-1563.4, 132.3], [-1544.2, 121.3], [-1473.9, 253.4], [-1486, 261], [-1527, 184], [-1519.5, 175]]);
const WEST_WING = outlineOf([[-1563.3, 220.9], [-1541, 197], [-1487.5, 292], [-1494.75, 289.9]]);
const SPINE = outlineOf([[-1541, 197], [-1527, 184], [-1486, 261], [-1487.5, 292]]);
const CORNER = outlineOf([[-1487.5, 292], [-1459.8, 278.5], [-1455.4, 286.2], [-1482, 300]]);
const LOBBY = outlineOf([[-1486, 261], [-1475.6, 254.4], [-1461.4, 279.3], [-1487.5, 292]]);
const LOBBY_ROOF = outlineOf([[-1487, 261.8], [-1469.3, 253.2], [-1457.9, 279.3], [-1487.8, 293]]);
const LOBBY_BACK = outlineOf([[-1482, 258.5], [-1467, 282]]);
const LEVELS = { deck: 13.1, lobbyRoof: { bottom: 21.5, top: 22.35 }, spine: { sill: 19, bottom: 22, top: 22.55 }, wingRoof: 19.1 } as const;

export const hansenWalls: readonly Ring[] = [shedCorners(FIELD_HOUSE), EAST_WING, WEST_WING, SPINE, CORNER, LOBBY].map((outline) => outline.map(({ x, z }) => [x, z] as const));

const sideOf = (outline: Outline, from: number): FacadeFrame => {
  const [start = { x: 0, z: 0 }, end = start] = [outline[from], outline[(from + 1) % outline.length]];
  return facadeFrame(start, end);
};
const EAST_FACE = sideOf(EAST_WING, 1);
const LOBBY_FACE = sideOf(LOBBY, 1);
export const HANSEN_LETTERS = placedIn(LOBBY_FACE, LOBBY_FACE.width / 2, LEVELS.deck + 1.25, 0.2);

const HIGH = { bottom: 14.9, top: 17.8 } as const;
const DEEP = { bottom: 12.4, top: 17.8 } as const;
const TALL = { bottom: FLOOR + 0.2, top: 17.8 } as const;
const EAST_WINDOWS: readonly FramedWindow[] = [
  { left: 1.2, right: 2.1, ...HIGH, panes: 1 }, { left: 3.4, right: 8.4, ...HIGH, panes: 4 }, { left: 10.2, right: 16.2, ...HIGH, panes: 5 }, { left: 18, right: 25, ...HIGH, panes: 6 }, { left: 26.8, right: 34, ...HIGH, panes: 6 },
  { left: 38, right: 42.8, ...DEEP, panes: 4 }, { left: 44.4, right: 49.2, ...DEEP, panes: 4 }, { left: 50.8, right: 55.6, ...DEEP, panes: 4 }, { left: 58.5, right: 65.5, ...HIGH, panes: 6 },
  { left: 69, right: 75, ...TALL, panes: 5 }, { left: 99, right: 106, ...DEEP, panes: 6 }, { left: 108, right: 115, ...DEEP, panes: 6 }, { left: 126, right: 134, ...HIGH, panes: 6 }, { left: 137, right: 145, ...HIGH, panes: 6 },
];
const LIGHT_SLOTS = [2.7, 9.3, 17.1, 25.9, 35.6] as const;
const SLATS = { spacing: 0.9, wide: 0.32, deep: 0.5, below: 5, behind: 1.2 } as const;
const SLOT = { wide: 0.16, high: 2.7 } as const;

export function buildHansen(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addGabledShed(kit, FIELD_HOUSE);
  for (const outline of [EAST_WING, WEST_WING, CORNER]) addBrickBlock(kit, outline);
  addSpine(kit);
  addEastFace(kit);
  addCornerWindow(kit);
  addWestWindows(kit);
  addLobby(kit);
  return kit.build();
}

function addBrickBlock(kit: Kit, outline: Outline): void {
  addWall(kit, { path: outline, closed: true, bottom: FOOT, top: PARAPET - 0.22, material: "brownBrick" });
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
  for (const x of LIGHT_SLOTS) addBox(kit, EAST_FACE, "litInterior", { x, bottom: FLOOR + 0.4, top: FLOOR + 0.4 + SLOT.high, width: SLOT.wide, back: 0, front: 0.02 });
}

function addCornerWindow(kit: Kit): void {
  const [east, south] = [sideOf(CORNER, 1), sideOf(CORNER, 2)];
  addFramedWindow(kit, east, { left: 0.05, right: 3.4, ...HIGH, panes: 3 });
  addFramedWindow(kit, south, { left: south.width - 3.8, right: south.width - 0.05, ...HIGH, panes: 3 });
}

function addWestWindows(kit: Kit): void {
  const face = sideOf(WEST_WING, 3);
  const [bay, wide] = [9, 6.2];
  for (let left = 3; left + wide < face.width - 2; left += bay) addFramedWindow(kit, face, { left, right: left + wide, ...HIGH, panes: 5 });
}

function addLobby(kit: Kit): void {
  const { deck, lobbyRoof, wingRoof } = LEVELS;
  const { width } = LOBBY_FACE;
  addPlane(kit, { outline: LOBBY, height: FLOOR, material: "concrete", facing: "up" });
  addPlane(kit, { outline: LOBBY, height: deck, material: "panel", facing: "up" });
  addWall(kit, { path: LOBBY.slice(1, 3), closed: false, bottom: FOOT, top: FLOOR, material: "concrete" });
  addWall(kit, { path: LOBBY_BACK, closed: false, bottom: deck, top: lobbyRoof.bottom, material: "litInterior" });
  for (let x = 1; x < width - 0.5; x += SLATS.spacing) addBox(kit, LOBBY_FACE, "cypress", { x, bottom: lobbyRoof.bottom - SLATS.below, top: lobbyRoof.bottom, width: SLATS.wide, back: -SLATS.behind - SLATS.deep, front: -SLATS.behind });
  addGlassRibbon(kit, { path: LOBBY.slice(1, 3), bottom: deck, top: lobbyRoof.bottom, bay: 1.8 });
  for (const path of [LOBBY.slice(0, 2), LOBBY.slice(2, 4)]) addGlassRibbon(kit, { path, bottom: wingRoof, top: lobbyRoof.bottom, bay: 1.8 });
  addBand(kit, { outline: LOBBY_ROOF, ...lobbyRoof, edge: "lightMetal", underside: "panel" });
  addBox(kit, LOBBY_FACE, "lightMetal", { x: width / 2, bottom: deck - 0.3, top: deck + 0.05, width, back: -0.2, front: 0.9 });
  addCurtain(kit, LOBBY_FACE, { left: 5.4, right: width, bottom: FLOOR, top: deck - 0.3, columns: 15, rows: 1, glass: "interior" });
  addBox(kit, LOBBY_FACE, "bronze", { x: 2.7, bottom: FLOOR, top: deck - 0.3, width: 5.4, back: 0, front: 0.16 });
  addGlassDoors(kit, LOBBY_FACE, { x: 2.7, floor: FLOOR });
}
