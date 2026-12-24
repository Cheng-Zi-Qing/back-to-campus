import type { BufferGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import { addSeating, clippedSouthOf, decksAlong } from "../../../src/architecture/grandstand";
import type { Rake } from "../../../src/architecture/grandstand";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, offsetPath, placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { archedWall } from "../../../src/architecture/romanesque";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";
import { addBrickWall, addEastFacade, addNorthFacade, BRICK, GROUND, WALL_TOP } from "./kinnickShell";
import { addPressBox, PRESS_BOX_SIGNS, PRESS_BOX_WALL } from "./kinnickPressBox";

export const KINNICK_IDS = [724621202, 724621203, 724621204, 724621205, 724621206, 964944654] as const;

const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const FIELD = -1.6;

const EAST_RAKE: Rake = [{ share: 0, y: -0.3 }, { share: 0.14, y: 2 }, { share: 0.26, y: 4.1 }, { share: 0.38, y: 6.5 }, { share: 0.5, y: 9 }, { share: 0.62, y: 11.7 }, { share: 0.74, y: 14.5 }, { share: 0.86, y: 17.5 }, { share: 1, y: 21 }];
const WEST_RAKE: Rake = [{ share: 0, y: -0.3 }, { share: 0.13, y: 2.1 }, { share: 0.3, y: 5.7 }, { share: 0.48, y: 9.5 }, { share: 0.66, y: 13.5 }, { share: 0.83, y: 18 }, { share: 0.95, y: 21.3 }, { share: 1, y: 22 }];
const EAST = outlineOf([[-1210.4, 231], [-1161.2, 231], [-1161.2, 360.5], [-1210.4, 360.5]]);
const WEST = outlineOf([[-1325.5, 230.4], [-1274.5, 230.4], [-1274.5, 361], [-1325.5, 361]]);

const NORTH_BACK = outlineOf([[-1320, 214], [-1275, 192.8], [-1214, 193], [-1164.5, 219]]);
const NORTH_END = 230.4;
const NORTH_DECKS = [
  { back: 2, front: 18.5, rake: [{ share: 0, y: 17.9 }, { share: 1, y: 30 }], foot: { front: 12.6, sides: GROUND } },
  { back: 20, front: 24.6, rake: [{ share: 0, y: 11.1 }, { share: 1, y: 12.8 }], foot: { front: 5.2, sides: 0 } },
  { back: 25, front: 38.3, rake: [{ share: 0, y: 0.5 }, { share: 1, y: 5.3 }], foot: { front: FIELD, sides: FIELD } },
] as const;
const NORTH_FACE = outlineOf([[-1322, 230.4], [-1322, 219.4], [-1320.2, 212.7], [-1275.3, 191.5], [-1213.7, 191.7], [-1165.6, 217], [-1161.4, 221.5], [-1161.4, 230.4]]);
const UPPER_CORNER = { peak: { x: -1165.4, z: 220.8 }, front: outlineOf([[-1182.6, 230.4], [-1172, 230.4]]), rake: [{ share: 0, y: 18.4 }, { share: 1, y: 30 }] } as const;
const PLATFORM_LEVEL = 19;
const PLATFORMS = [
  outlineOf([[-1165.6, 220.2], [-1165.6, 217], [-1161.4, 221.5], [-1161.4, 230.9], [-1172.4, 230.9]]),
  outlineOf([[-1318.4, 215.5], [-1311.3, 230.4], [-1322, 230.4], [-1322, 219.4], [-1320.2, 212.7]]),
] as const;
const CONCOURSE = { back: 20, front: 18.5, level: 12.75 } as const;

const SOUTH_LOWER = {
  front: outlineOf([[-1280, 366], [-1270.5, 361], [-1266, 360], [-1224, 360], [-1219.5, 361], [-1211, 366]]),
  back: outlineOf([[-1292.5, 369.5], [-1284.5, 379], [-1273.5, 385], [-1217, 385], [-1206, 379], [-1198.5, 369.5]]),
  rake: [{ share: 0, y: -0.9 }, { share: 1, y: 6.9 }],
} as const;
const SOUTH_UPPER = {
  front: outlineOf([[-1293.5, 377.8], [-1287.5, 383.5], [-1275, 389.8], [-1216, 390.2], [-1203.5, 384.5], [-1196.5, 377.8]]),
  back: outlineOf([[-1316.5, 395.2], [-1307.5, 406.6], [-1281.5, 419.6], [-1209.5, 419.9], [-1183.5, 407.2], [-1174.5, 396.6]]),
  rake: [{ share: 0, y: 9.6 }, { share: 1, y: 20.6 }],
} as const;
const SOUTH_WALL = outlineOf([[-1173.6, 396.7], [-1183, 408], [-1209.2, 421], [-1281.8, 421], [-1308, 407.6], [-1317.6, 395.2]]);

const PORTAL = { x: -1243.5, face: 422.4, wide: 17, floor: 7.9, springing: 13.2, radius: 1.35, spacing: 5.4, top: 23.6, panelFrom: 20.9 } as const;
const PIER = { wide: 7, top: 24.4, front: 0.9 } as const;
const PORTAL_FRAME = facadeFrame({ x: PORTAL.x + PORTAL.wide / 2, z: PORTAL.face }, { x: PORTAL.x - PORTAL.wide / 2, z: PORTAL.face });
const BOARD_STEPS = [[41, 25.2, 37], [31, 37, 39], [20, 39, 40.2], [8, 40.2, 42]] as const;
const SOUTH_BOARD = facadeFrame({ x: PORTAL.x + 20.5, z: 421.6 }, { x: PORTAL.x - 20.5, z: 421.6 });
const NORTH_BOARD = facadeFrame({ x: -1262, z: 194 }, { x: -1221.5, z: 194 });

const deckRing = (front: readonly PlanPoint[], back: readonly PlanPoint[]): Ring => [...front, ...[...back].reverse()].map(({ x, z }) => [x, z] as const);
const plainRing = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
const northRing: Ring = [[-1320, 214], [-1275, 191.4], [-1214, 191.4], [-1168, 216], [-1174, 230.4], [-1210, 230.4], [-1222, 231.4], [-1267, 231.4], [-1279, 230.4], [-1314, 230.4]];
export const kinnickWalls: readonly Ring[] = [plainRing(EAST), plainRing(WEST), northRing, ...PLATFORMS.map(plainRing), deckRing(SOUTH_LOWER.front, SOUTH_LOWER.back), deckRing(SOUTH_UPPER.front, SOUTH_WALL.toReversed()), PRESS_BOX_WALL];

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
  return kit.build();
}

function addSideStands(kit: Kit): void {
  const foot = { front: FIELD, sides: FIELD } as const;
  const [a, b, c, d] = EAST as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  addSeating(kit, { front: [a, d], back: [b, c], profile: EAST_RAKE, foot, brick: BRICK, walls: [true, true] });
  addEastFacade(kit);
  const [e, f, g, h] = WEST as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  addSeating(kit, { front: [g, f], back: [h, e], profile: WEST_RAKE, foot, brick: BRICK, walls: [true, true] });
  addBrickWall(kit, [h, e]);
}

function addNorthStand(kit: Kit): void {
  NORTH_DECKS.forEach(({ back, front, rake, foot }, level) => {
    const decks = decksAlong(NORTH_BACK, { back, front });
    decks.forEach((deck, index) => {
      const isWing = index !== 1;
      const edges = isWing ? { front: clippedSouthOf(deck.front, NORTH_END), back: clippedSouthOf(deck.back, NORTH_END) } : deck;
      addSeating(kit, { ...edges, profile: rake, foot, brick: BRICK, walls: [index === 0, index === decks.length - 1 && level !== 0] });
    });
  });
  const [inner, outer] = [CONCOURSE.back, CONCOURSE.front].map((away) => offsetPath(NORTH_BACK, false, -away));
  if (inner === undefined || outer === undefined) return;
  kit.add("concrete", sweepGeometry({ path: outer, closed: false, profile: [{ out: 0, y: CONCOURSE.level }, { out: CONCOURSE.front - CONCOURSE.back, y: CONCOURSE.level }] }));
  addWall(kit, { path: offsetPath(NORTH_BACK, false, -1.9), closed: false, bottom: WALL_TOP - 0.3, top: 31, material: "steel" });
  kit.add("concrete", sweepGeometry({ path: NORTH_BACK, closed: false, profile: [{ out: 1.3, y: WALL_TOP - 0.2 }, { out: -1.9, y: WALL_TOP - 0.2 }] }));
  addNorthFacade(kit, NORTH_FACE);
  addUpperCorner(kit);
  for (const outline of PLATFORMS) addPlane(kit, { outline, height: PLATFORM_LEVEL, material: "concrete", facing: "up" });
}

function addUpperCorner(kit: Kit): void {
  const { peak, front, rake } = UPPER_CORNER;
  const [from, to] = [requirePresent(front[0], "corner start"), requirePresent(front[1], "corner end")];
  addSeating(kit, { front: [from, to], back: [peak, peak], profile: rake, foot: { front: GROUND, sides: GROUND }, brick: BRICK, walls: [false, true] });
}

function addSouthStand(kit: Kit): void {
  for (const { front, back, rake, foot } of [{ ...SOUTH_LOWER, foot: FIELD }, { ...SOUTH_UPPER, foot: GROUND }]) {
    front.slice(1).forEach((to, index) => addSeating(kit, {
      front: [requirePresent(front[index], "front corner"), to],
      back: [requirePresent(back[index], "back corner"), requirePresent(back[index + 1], "back corner")],
      profile: rake, foot: { front: foot, sides: foot }, brick: BRICK, walls: [index === 0, index === front.length - 2],
    }));
  }
  addBrickWall(kit, SOUTH_WALL);
  SOUTH_WALL.slice(1).forEach((to, index) => addWindowRow(kit, facadeFrame(requirePresent(SOUTH_WALL[index], "wall corner"), to)));
}

const WINDOW = { bay: 8.7, wide: 1.9, bottom: 13.4, top: 16.2, margin: 3 } as const;

function addWindowRow(kit: Kit, frame: FacadeFrame): void {
  const count = Math.floor((frame.width - 2 * WINDOW.margin) / WINDOW.bay);
  for (let index = 0; index < count; index++) {
    const x = frame.width / 2 + (index - (count - 1) / 2) * WINDOW.bay;
    addFramedWindow(kit, frame, { left: x - WINDOW.wide / 2, right: x + WINDOW.wide / 2, bottom: WINDOW.bottom, top: WINDOW.top, panes: 2 });
  }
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
  for (const [width, bottom, top] of BOARD_STEPS) addBox(kit, SOUTH_BOARD, "fin", { x: SOUTH_BOARD.width / 2, bottom, top, width, back: -1.7, front: 0 });
  addBox(kit, SOUTH_BOARD, "bronze", { x: SOUTH_BOARD.width / 2, bottom: 26, top: 36.2, width: 38.6, back: -1.78, front: -1.7 });
  for (let post = 0; post <= 6; post++) addBox(kit, SOUTH_BOARD, "steel", { x: 2 + (post * (SOUTH_BOARD.width - 4)) / 6, bottom: 20, top: 25.2, width: 0.45, back: -1.2, front: -0.7 });
  addBox(kit, NORTH_BOARD, "fin", { x: NORTH_BOARD.width / 2, bottom: 31.2, top: 44.2, width: NORTH_BOARD.width, back: -2.4, front: 0 });
  addBox(kit, NORTH_BOARD, "bronze", { x: NORTH_BOARD.width / 2, bottom: 32, top: 43.4, width: NORTH_BOARD.width - 1.6, back: -2.48, front: -2.4 });
  for (let post = 0; post <= 6; post++) addBox(kit, NORTH_BOARD, "steel", { x: 2 + (post * (NORTH_BOARD.width - 4)) / 6, bottom: 22, top: 31.2, width: 0.5, back: -1, front: -0.4 });
}
