import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, centersOf, ringOf } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { boxBetween, facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

const BODY = { x: [-1344, -1322], z: [243.8, 348.3] } as const;
const WHOLE = { x: [-1343.8, -1323.9], z: [236.7, 355.1] } as const;
const FOOT = 7;
const FLOOR = 7.9;
const BRICK_TOP = 20.6;
const BAND_TOP = 23.4;
const ROOF = 45.2;
const CANOPY = { bottom: 47.9, top: 48.35 } as const;
const TOWERS = [[28.5, 40.5], [64, 76]] as const;
const WINGS = [[0, 28.5], [76, 104.5]] as const;
const CENTER = [40.5, 64] as const;
const TOWER_FRONT = 1;

export const PRESS_BOX_WALL: Ring = ringOf({ x: BODY.x, z: WHOLE.z });
const WEST_FACE = facadeFrame({ x: BODY.x[0], z: BODY.z[1] }, { x: BODY.x[0], z: BODY.z[0] });
const FIELD_FACE = facadeFrame({ x: BODY.x[1], z: BODY.z[0] }, { x: BODY.x[1], z: BODY.z[1] });
const middleOf = ([left, right]: readonly [number, number]): number => (left + right) / 2;

export const PRESS_BOX_SIGNS: readonly Sign[] = [
  { width: 17, height: 2, color: "#8b7f6a", lines: [{ text: "KINNICK STADIUM", font: "500 90px Georgia, 'Times New Roman', serif", baseline: 92 }], matrix: placedIn(WEST_FACE, middleOf(CENTER), (BRICK_TOP + BAND_TOP) / 2, 0.2) },
  { width: 22, height: 1.4, color: "#4a4d50", lines: [{ text: "PAUL W BRECHLER PRESS BOX", font: "600 52px Helvetica, Arial, sans-serif", baseline: 50 }], matrix: placedIn(FIELD_FACE, FIELD_FACE.width / 2, 28, 1.45) },
];

export function addPressBox(kit: Kit): void {
  for (const plot of [WHOLE, BODY]) {
    const outline = ringOf(plot).map(([x, z]): PlanPoint => ({ x, z }));
    for (const [bottom, top, material] of [[FOOT, BRICK_TOP, "brownBrick"], [BRICK_TOP, BAND_TOP, "precast"], [BAND_TOP, ROOF, "paleMetal"]] as const) addWall(kit, { path: outline, closed: true, bottom, top, material });
    addPlane(kit, { outline, height: ROOF - 0.3, material: "roof", facing: "up" });
  }
  for (const tower of TOWERS) addTower(kit, tower);
  addCenter(kit);
  for (const wing of WINGS) addWing(kit, wing);
  for (const span of [...WINGS, CENTER]) addCanopy(kit, span);
  addEnds(kit);
  addFieldFace(kit);
}

function addTower(kit: Kit, span: readonly [number, number]): void {
  const [x, width] = [middleOf(span), span[1] - span[0]];
  for (const [bottom, top, material] of [[FOOT, BRICK_TOP, "brownBrick"], [BRICK_TOP, BAND_TOP - 1.4, "precast"], [BAND_TOP - 1.4, 49.3, "paleMetal"]] as const) addBox(kit, WEST_FACE, material, { x, bottom, top, width, back: -8, front: TOWER_FRONT });
  const face = facadeFrameAhead(TOWER_FRONT);
  addCurtain(kit, face, { left: x - 2.3, right: x + 2.3, bottom: 24.4, top: 41.5, columns: 4, rows: 11 });
  addCurtain(kit, face, { left: x - 2.3, right: x + 2.3, bottom: FLOOR + 1.2, top: BRICK_TOP - 1.2, columns: 4, rows: 7 });
}

const facadeFrameAhead = (front: number): FacadeFrame => facadeFrame({ x: BODY.x[0] - front, z: BODY.z[1] }, { x: BODY.x[0] - front, z: BODY.z[0] });

function addCenter(kit: Kit): void {
  const [left, right] = CENTER;
  addCurtain(kit, WEST_FACE, { left, right, bottom: BAND_TOP + 0.2, top: 40, columns: 18, rows: 11 });
  addBox(kit, WEST_FACE, "precast", { x: middleOf(CENTER), bottom: BRICK_TOP, top: BAND_TOP + 0.2, width: right - left, back: 0, front: 0.12 });
  for (const x of [left + 7.2, left + 11.75, left + 16.3]) addBox(kit, WEST_FACE, "bronze", { x, bottom: FOOT, top: 18.8, width: 3, back: 0, front: 0.06 });
  for (const x of [left + 2.8, right - 2.8]) addBox(kit, WEST_FACE, "precast", { x, bottom: 10.6, top: 17, width: 2.6, back: 0, front: 0.12 });
}

function addWing(kit: Kit, wing: readonly [number, number]): void {
  const outer = wing[0] === 0 ? 1 : -1;
  const x = middleOf(wing);
  addBox(kit, WEST_FACE, "precast", { x, bottom: 17.4, top: 17.9, width: wing[1] - wing[0], back: 0, front: 0.12 });
  for (const step of [-8, 0, 8]) addBox(kit, WEST_FACE, "bronze", { x: x + step, bottom: FOOT, top: 15.6, width: 5, back: 0, front: 0.06 });
  addCurtain(kit, WEST_FACE, { left: x - 3, right: x + 3, bottom: 38.4, top: 42.6, columns: 4, rows: 3 });
  addBox(kit, WEST_FACE, "lightMetal", { x, bottom: BAND_TOP, top: 38.2, width: 5, back: 0, front: 0.05 });
  for (const [offset, level] of [[-9, 34.6], [9, 34.6], [-9, 27.6], [9, 30.2]] as const) addBox(kit, WEST_FACE, "lightMetal", { x: x + offset * outer, bottom: level, top: level + 0.7, width: 6.5, back: 0, front: 0.05 });
  addBox(kit, WEST_FACE, "lightMetal", { x, bottom: 43.4, top: 44.2, width: wing[1] - wing[0], back: 0, front: 0.05 });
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

const RIBBONS = [[22.6, 26.2], [30.6, 34.6], [37.2, 41.2]] as const;
const FASCIAS = [[26.2, 29.8], [34.6, 37.2], [41.2, 43.4]] as const;

function addFieldFace(kit: Kit): void {
  const { width } = FIELD_FACE;
  for (const [bottom, top] of RIBBONS) addCurtain(kit, FIELD_FACE, { left: 0.5, right: width - 0.5, bottom, top, columns: 40, rows: 1 });
  for (const [bottom, top] of FASCIAS) addBox(kit, FIELD_FACE, "paleMetal", { x: width / 2, bottom, top, width, back: 0, front: 1.4 });
  const outline = [[-1329, 243.8], [-1319, 243.8], [-1319, 348.3], [-1329, 348.3]].map(([x = 0, z = 0]): PlanPoint => ({ x, z }));
  const slopeAt = ({ x }: PlanPoint): number => 45.8 + ((x + 1329) / 10) * 3.7;
  addPlane(kit, { outline, height: (spot) => slopeAt(spot) + 0.35, material: "lightMetal", facing: "up" });
  addPlane(kit, { outline, height: slopeAt, material: "lightMetal", facing: "down" });
  for (const north of END_BEAMS) addEndBeam(kit, north);
  addBox(kit, FIELD_FACE, "lightMetal", { x: width / 2, bottom: 49.6, top: 50.2, width, back: 2.9, front: 3.05 });
  for (const x of centersOf(width, 8)) addBox(kit, FIELD_FACE, "paleMetal", { x, bottom: ROOF - 0.3, top: 48.8, width: 0.4, back: -0.6, front: -0.2 });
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
