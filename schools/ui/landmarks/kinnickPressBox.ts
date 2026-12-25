import { BoxGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, centersOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { addPanelJoints } from "../../../src/architecture/panelJoints";
import { boxBetween, facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";
import { BRICK, IOWA_TABLET } from "./kinnickShell";

const BODY = { x: [-1344, -1322], z: [243.8, 348.3] } as const;
const WHOLE = { x: [-1343.8, -1323.9], z: [236.7, 355.1] } as const;
const NORTH_END = { x: WHOLE.x, z: [WHOLE.z[0], BODY.z[0]] } as const;
const SOUTH_END = { x: WHOLE.x, z: [BODY.z[1], WHOLE.z[1]] } as const;
const FOOT = 7;
const FLOOR = 7.9;
const BRICK_TOP = 20.6;
const BAND_TOP = 23.4;
const ROOF = 45.2;
const CANOPY = { bottom: 47.2, top: 47.65 } as const;
const TOWERS = [[25.3, 37.3], [69.3, 81.3]] as const;
const WINGS = [[0, 25.3], [81.3, 104.5]] as const;
const CENTER = [37.3, 69.3] as const;
const TOWER_GLASS = [29, 77.6] as const;
const TOWER_FRONT = 1;
const PANEL = { wide: 3, high: 1 } as const;
const DARK_BANDS = [[43.4, 44.2], [37.9, 38.6]] as const;
const RECESS = 2.5;

export const PRESS_BOX_WALL: Ring = ringOf({ x: BODY.x, z: WHOLE.z });
const WEST_FACE = facadeFrame({ x: BODY.x[0], z: BODY.z[1] }, { x: BODY.x[0], z: BODY.z[0] });
const FACE = { x: -1325, recess: -1329, north: 236.7, south: 355.1 } as const;
const PLAY_FACE = facadeFrame({ x: FACE.x, z: FACE.north }, { x: FACE.x, z: FACE.south });
const LOWER_SLAB = { base: 20.6, sill: 22.6, glass: 25.1, rail: 27.7, deck: 26.7, front: 3.5 } as const;
const middleOf = ([left, right]: readonly [number, number]): number => (left + right) / 2;

export const PRESS_BOX_SIGNS: readonly Sign[] = [
  { width: 17, height: 2, color: "#8b7f6a", lines: [{ text: "KINNICK STADIUM", font: "500 90px Georgia, 'Times New Roman', serif", baseline: 92 }], matrix: placedIn(WEST_FACE, middleOf(CENTER), (BRICK_TOP + BAND_TOP) / 2, 0.2) },
  { width: 22, height: 1.4, color: "#4a4d50", lines: [{ text: "PAUL W BRECHLER PRESS BOX", font: "600 52px Helvetica, Arial, sans-serif", baseline: 50 }], matrix: placedIn(PLAY_FACE, PLAY_FACE.width / 2, 26.4, LOWER_SLAB.front + 0.05) },
  ...[40.4, 66.2].map((x): Sign => ({ ...IOWA_TABLET, matrix: placedIn(WEST_FACE, x, 16.1, 0.1) })),
];

export function addPressBox(kit: Kit): void {
  for (const [plot, base] of [[NORTH_END, WHOLE.x[0]], [SOUTH_END, WHOLE.x[0]], [BODY, BODY.x[0] + RECESS]] as const) {
    const shell = ([west, east]: readonly [number, number], [bottom, top]: readonly [number, number], material: FacadeMaterial): void => {
      const outline = ringOf({ x: [west, east], z: plot.z }).map(([x, z]): PlanPoint => ({ x, z }));
      addWall(kit, { path: outline, closed: true, bottom, top, material });
      addPlane(kit, { outline, height: bottom, material: "precast", facing: "down" });
    };
    shell([base, FACE.recess], [FOOT, BRICK_TOP], BRICK);
    shell([plot.x[0], FACE.recess], [BRICK_TOP, BAND_TOP], "precast");
    shell([plot.x[0], FACE.recess], [BAND_TOP, UPPER_FLOOR], "paleMetal");
    shell([plot.x[0], FACE.x], [UPPER_FLOOR, ROOF], "paleMetal");
    addPlane(kit, { outline: ringOf({ x: [plot.x[0], FACE.x], z: plot.z }).map(([x, z]) => ({ x, z })), height: ROOF - 0.3, material: "roof", facing: "up" });
  }
  addPieredBase(kit);
  for (const tower of TOWERS) addTower(kit, tower);
  addCenter(kit);
  for (const wing of WINGS) addWing(kit, wing);
  for (const span of [...WINGS, CENTER]) addCanopy(kit, span);
  addEnds(kit);
  addFieldFace(kit);
}

type Doorway = Readonly<{ x: number; wide: number; top: number }>;
const WING_DOORWAYS: readonly Doorway[] = [[5.85, 4.1], [12.4, 3.6], [18.05, 3.5], [88.55, 3.5], [94.2, 3.6], [100.75, 4.1]].map(([x = 0, wide = 0]) => ({ x, wide, top: 17 }));
const CENTER_DOORWAYS: readonly Doorway[] = [46.6, 53.3, 60].map((x) => ({ x, wide: 5.3, top: BRICK_TOP }));
const DOORWAYS: readonly Doorway[] = [...WING_DOORWAYS, ...CENTER_DOORWAYS].toSorted((one, other) => one.x - other.x);
const DARK_TOP = 16.5;
const STONE_FOOT = 10.2;

function addPieredBase(kit: Kit): void {
  const edges = [0, ...DOORWAYS.flatMap(({ x, wide }) => [x - wide / 2, x + wide / 2]), WEST_FACE.width];
  for (let index = 0; index < edges.length; index += 2) {
    const [left = 0, right = 0] = [edges[index], edges[index + 1]];
    addBox(kit, WEST_FACE, BRICK, { x: (left + right) / 2, bottom: STONE_FOOT, top: BRICK_TOP, width: right - left, back: -RECESS, front: 0 });
    addBox(kit, WEST_FACE, "precast", { x: (left + right) / 2, bottom: FOOT, top: STONE_FOOT, width: right - left, back: -RECESS, front: 0.08 });
  }
  for (const { x, wide, top } of DOORWAYS) {
    if (top < BRICK_TOP) addBox(kit, WEST_FACE, BRICK, { x, bottom: top, top: BRICK_TOP, width: wide, back: -RECESS, front: 0 });
    addBox(kit, WEST_FACE, "bronze", { x, bottom: FOOT, top: Math.min(top, DARK_TOP), width: wide, back: -RECESS, front: -RECESS + 0.08 });
    if (top > DARK_TOP) addBox(kit, WEST_FACE, "precast", { x, bottom: DARK_TOP, top, width: wide, back: -RECESS, front: -RECESS + 0.12 });
  }
  for (const { x, wide } of CENTER_DOORWAYS) addBox(kit, WEST_FACE, "bronze", { x, bottom: 12.2, top: 12.6, width: wide - 0.4, back: -1, front: 1.5 });
}

function addTower(kit: Kit, span: readonly [number, number]): void {
  const [x, width] = [middleOf(span), span[1] - span[0]];
  for (const [bottom, top, material] of [[FOOT, STONE_FOOT, "precast"], [STONE_FOOT, BRICK_TOP, BRICK], [BRICK_TOP, BAND_TOP - 1.4, "precast"], [BAND_TOP - 1.4, 49.3, "paleMetal"]] as const) addBox(kit, WEST_FACE, material, { x, bottom, top, width, back: -8, front: TOWER_FRONT });
  const face = facadeFrameAhead(TOWER_FRONT);
  const glass = x < middleOf(CENTER) ? TOWER_GLASS[0] : TOWER_GLASS[1];
  addCurtain(kit, face, { left: glass - 2.7, right: glass + 2.7, bottom: 24.4, top: 38, columns: 2, rows: 10, glass: "smokeGlass" });
  addPanelJoints(kit, face, { left: span[0], right: span[1], bottom: BAND_TOP - 1.4, top: 49.3, panel: PANEL });
  for (const [bottom, top] of DARK_BANDS) addBox(kit, face, "lightMetal", { x, bottom, top, width, back: 0, front: 0.05 });
  addCurtain(kit, face, { left: glass - 2.7, right: glass + 2.7, bottom: 12.8, top: BRICK_TOP - 0.4, columns: 4, rows: 5, glass: "smokeGlass" });
  addCurtain(kit, face, { left: glass - 2.5, right: glass + 2.5, bottom: FLOOR, top: 12.2, columns: 6, rows: 2 });
  addBox(kit, face, "bronze", { x: glass, bottom: 12.2, top: 12.6, width: 7, back: 0, front: 1.8 });
}

const facadeFrameAhead = (front: number): FacadeFrame => facadeFrame({ x: BODY.x[0] - front, z: BODY.z[1] }, { x: BODY.x[0] - front, z: BODY.z[0] });

function addCenter(kit: Kit): void {
  const [left, right] = CENTER;
  addCurtain(kit, WEST_FACE, { left, right, bottom: BAND_TOP + 0.2, top: 40, columns: 9, rows: 11, glass: "smokeGlass" });
  addBox(kit, WEST_FACE, "precast", { x: middleOf(CENTER), bottom: BRICK_TOP, top: BAND_TOP + 0.2, width: right - left, back: 0, front: 0.12 });
}

function addWing(kit: Kit, wing: readonly [number, number]): void {
  const outer = wing[0] === 0 ? 1 : -1;
  const x = middleOf(wing);
  addBox(kit, WEST_FACE, "precast", { x, bottom: 17.4, top: 17.9, width: wing[1] - wing[0], back: 0, front: 0.12 });
  addCurtain(kit, WEST_FACE, { left: x - 3, right: x + 3, bottom: 38.9, top: 42.9, columns: 2, rows: 2, glass: "smokeGlass" });
  addBox(kit, WEST_FACE, "lightMetal", { x, bottom: BAND_TOP, top: 38.2, width: 5, back: 0, front: 0.05 });
  for (const [offset, level] of [[-9, 34.6], [9, 34.6], [-9, 27.6], [9, 30.2]] as const) addBox(kit, WEST_FACE, "lightMetal", { x: x + offset * outer, bottom: level, top: level + 0.7, width: 6.5, back: 0, front: 0.05 });
  for (const [bottom, top] of DARK_BANDS) addBox(kit, WEST_FACE, "lightMetal", { x, bottom, top, width: wing[1] - wing[0], back: 0, front: 0.05 });
  addPanelJoints(kit, WEST_FACE, { left: wing[0], right: wing[1], bottom: BAND_TOP, top: ROOF, panel: PANEL });
}

function addCanopy(kit: Kit, [left, right]: readonly [number, number]): void {
  addBox(kit, WEST_FACE, "lightMetal", { x: (left + right) / 2, ...CANOPY, width: right - left, back: -4.8, front: 1.6 });
  addBox(kit, WEST_FACE, "curtainGlass", { x: (left + right) / 2, bottom: ROOF, top: CANOPY.bottom, width: right - left - 0.4, back: -4.4, front: -4.2 });
  for (const x of centersOf(right - left, 5)) addBox(kit, WEST_FACE, "paleMetal", { x: left + x, bottom: ROOF - 0.3, top: CANOPY.bottom, width: 0.6, back: -1.2, front: -0.6 });
}

function addEnds(kit: Kit): void {
  const [west, east] = WHOLE.x;
  const [north, south] = WHOLE.z;
  const faces = [facadeFrame({ x: west, z: north }, { x: east, z: north }), facadeFrame({ x: east, z: south }, { x: west, z: south })];
  for (const face of faces) {
    for (const x of [4, face.width - 4]) addCurtain(kit, face, { left: x - 1.4, right: x + 1.4, bottom: BAND_TOP + 0.4, top: 43.6, columns: 2, rows: 14 });
    addBox(kit, face, "lightMetal", { x: face.width / 2, bottom: 33.6, top: 34.4, width: face.width, back: 0, front: 0.05 });
    addBox(kit, face, "bronze", { x: face.width / 2, bottom: FOOT, top: FLOOR + 3.2, width: 5, back: 0, front: 0.06 });
  }
}

const UPPER_FLOOR = 33;
const WINDOW_BANDS = [[34.8, 37.5], [39, 41.6]] as const;
const END_GLASS = 6.9;
const COLUMN = { bay: 9.8, wide: 0.7 } as const;

function addFieldFace(kit: Kit): void {
  const { width } = PLAY_FACE;
  const middle = width / 2;
  const { base, sill, glass, rail, deck, front } = LOWER_SLAB;
  addBox(kit, PLAY_FACE, "paleMetal", { x: middle, bottom: base, top: sill, width, back: -4, front: front - 0.3 });
  addCurtain(kit, facadeFrame({ x: FACE.x + front - 0.6, z: FACE.north }, { x: FACE.x + front - 0.6, z: FACE.south }), { left: 0.3, right: width - 0.3, bottom: sill, top: glass, columns: 80, rows: 2 });
  addBox(kit, PLAY_FACE, "bronze", { x: middle, bottom: sill, top: glass, width: width - 0.6, back: -4, front: front - 0.7 });
  addBox(kit, PLAY_FACE, "paleMetal", { x: middle, bottom: glass, top: deck, width, back: -4, front });
  addBox(kit, PLAY_FACE, "paleMetal", { x: middle, bottom: deck, top: rail, width, back: front - 0.2, front });
  addCurtain(kit, facadeFrame({ x: FACE.recess, z: FACE.north }, { x: FACE.recess, z: FACE.south }), { left: 0.3, right: width - 0.3, bottom: deck, top: UPPER_FLOOR - 0.6, columns: 60, rows: 3, glass: "glass", frameMaterial: "bronze" });
  for (const x of centersOf(width, COLUMN.bay)) addBox(kit, PLAY_FACE, "paleMetal", { x, bottom: deck, top: UPPER_FLOOR, width: COLUMN.wide, back: -1.6, front: -0.9 });
  for (const [bottom, top] of WINDOW_BANDS) addCurtain(kit, PLAY_FACE, { left: END_GLASS, right: width - END_GLASS, bottom, top, columns: 70, rows: 2 });
  addBox(kit, PLAY_FACE, "bronze", { x: middle, bottom: UPPER_FLOOR - 0.05, top: UPPER_FLOOR + 0.35, width, back: -0.2, front: 0.12 });
  for (const x of [END_GLASS / 2, width - END_GLASS / 2]) addCurtain(kit, PLAY_FACE, { left: x - END_GLASS / 2, right: x + END_GLASS / 2, bottom: UPPER_FLOOR + 0.35, top: ROOF - 0.4, columns: 4, rows: 8 });
  addSunShade(kit);
  for (const north of END_BEAMS) addEndBeam(kit, north);
}

const SHADE = { low: { x: -1329, y: 45.4 }, high: { x: -1319.3, y: 49.4 }, north: 243.8, south: 348.3, bay: 3.9, purlins: 6, thick: 0.22 } as const;
const SHADE_LIGHTS = [270, 296, 322] as const;

function addSunShade(kit: Kit): void {
  const { low, high, north, south, bay, purlins, thick } = SHADE;
  const [across, up] = [high.x - low.x, high.y - low.y];
  const lean = Math.atan2(up, across);
  const count = Math.round((south - north) / bay);
  for (let index = 0; index <= count; index++) {
    const z = north + ((south - north) * index) / count;
    for (const drop of [0, 1.1]) kit.add("lightMetal", new BoxGeometry(Math.hypot(across, up), thick, thick * 0.8).rotateZ(lean).translate((low.x + high.x) / 2, (low.y + high.y) / 2 - drop * 0.6, z));
    kit.add("lightMetal", boxBetween([-1325.2, ROOF - 0.3, z - 0.1], [-1325, low.y + (up * 4) / across, z + 0.1]));
  }
  for (let index = 0; index <= purlins; index++) {
    const share = index / purlins;
    kit.add("lightMetal", boxBetween([low.x + across * share - 0.09, low.y + up * share + 0.05, north], [low.x + across * share + 0.09, low.y + up * share + 0.25, south]));
  }
  for (const z of SHADE_LIGHTS) for (const row of [0, 1, 2]) kit.add("steel", boxBetween([-1322.4 + row * 0.5, 45.7 + row * 0.75, z - 3.6], [-1322.1 + row * 0.5, 46.3 + row * 0.75, z + 3.6]));
}

const END_BEAMS = [243.8, 347.1] as const;
const END_BEAM = { west: -1345, east: -1319, low: 47.7, high: 49.6, wide: 1.2, thick: 0.45 } as const;

function addEndBeam(kit: Kit, north: number): void {
  const { west, east, low, high, wide, thick } = END_BEAM;
  const outline: PlanPoint[] = [{ x: west, z: north }, { x: east, z: north }, { x: east, z: north + wide }, { x: west, z: north + wide }];
  const slopeAt = ({ x }: PlanPoint): number => low + ((x - west) / (east - west)) * (high - low);
  addPlane(kit, { outline, height: slopeAt, material: "lightMetal", facing: "up" });
  addPlane(kit, { outline, height: (spot) => slopeAt(spot) - thick, material: "lightMetal", facing: "down" });
  for (const z of [north, north + wide]) for (const x of centersOf(east - west, 5)) kit.add("paleMetal", boxBetween([west + x - 0.2, ROOF - 0.3, z - 0.1], [west + x + 0.2, slopeAt({ x: west + x, z }), z + 0.1]));
}
