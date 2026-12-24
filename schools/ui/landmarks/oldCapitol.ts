import { BoxGeometry, BufferGeometry, CylinderGeometry, Matrix4, Shape, ShapeGeometry, SphereGeometry } from "three";
import type { MeshKit } from "../../../src/architecture/meshKit";
import { createMeshKit } from "../../../src/architecture/meshKit";
import {
  boxBetween,
  facadeFrame,
  flutedShaft,
  placedIn,
  quadsGeometry,
  rectanglePath,
  regularPath,
  sweepGeometry,
  turned,
  wallGeometry,
} from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint, ProfilePoint } from "../../../src/architecture/parts";
import { requirePresent } from "../../../src/invariant";

export type OldCapitolMaterial =
  | "ashlar" | "smoothStone" | "paintedWood" | "roofMetal" | "gold" | "glass" | "sash" | "door" | "ironwork" | "curtain";
type Kit = MeshKit<OldCapitolMaterial>;

export const OLD_CAPITOL_HEIGHTS = {
  basement: 2.1,
  entablature: 10.95,
  eaves: 13.3,
  porticoRidge: 15.7,
  ridge: 17.9,
  towerBase: 21.05,
  belfry: 24.8,
  drum: 28.75,
  domeSpring: 29.95,
  domeTop: 32.5,
  flagpole: 40.5,
} as const;

const H = OLD_CAPITOL_HEIGHTS;
const BODY = { x: 20, z: 38.5 } as const;
const PORTICO = { width: 13.4, depth: 3.4 } as const;
const REVEAL = 0.28;
const EAVE_OVERHANG = 0.75;
const WINDOW = { width: 1.3, height: 2.65, lowerSill: 3.15, upperSill: 7.95 } as const;
const PILASTER = { width: 1.25, depth: 0.16 } as const;
const BAY_CENTERS = [1.95, 6.15, 10.35] as const;
const COLUMN_OFFSETS = [-6, -2, 2, 6] as const;

export function buildOldCapitol(): ReadonlyMap<OldCapitolMaterial, BufferGeometry> {
  const kit = createMeshKit<OldCapitolMaterial>();
  const [northWest, northEast, southEast, southWest] = rectanglePath(0, 0, BODY.x, BODY.z) as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  for (const [start, end] of [[northEast, southEast], [southWest, northWest]] as const) addLongFacade(kit, facadeFrame(start, end));
  for (const [start, end] of [[northWest, northEast], [southEast, southWest]] as const) addGableEnd(kit, facadeFrame(start, end));
  addBodyTrim(kit);
  addMainRoof(kit);
  addPortico(kit, 1);
  addPortico(kit, -1);
  addEastSteps(kit);
  addWestSteps(kit);
  addTower(kit);
  return kit.build();
}

const ENTABLATURE_PROFILE: readonly ProfilePoint[] = [
  { out: 0.17, y: H.entablature },
  { out: 0.17, y: 11.5 },
  { out: 0.25, y: 11.5 },
  { out: 0.25, y: 11.62 },
  { out: 0.19, y: 11.62 },
  { out: 0.19, y: 12.55 },
  { out: 0.34, y: 12.6 },
  { out: 0.4, y: 12.78 },
  { out: 0.68, y: 12.82 },
  { out: 0.68, y: 13.04 },
  { out: EAVE_OVERHANG, y: 13.14 },
  { out: EAVE_OVERHANG, y: H.eaves },
  { out: 0, y: H.eaves + 0.02 },
];

function addLongFacade(kit: Kit, frame: FacadeFrame): void {
  const middle = frame.width / 2;
  const wing = [...BAY_CENTERS, ...BAY_CENTERS.map((x) => frame.width - x)];
  const underPortico = [middle - 4, middle + 4];
  const windows = [
    ...wing.flatMap(storeyWindows),
    ...underPortico.flatMap(storeyWindows),
    windowAt(middle, WINDOW.upperSill),
  ];
  const doorway: Opening = { x: middle, bottom: H.basement, width: 1.75, height: 3.55 };
  addMasonry(kit, frame, wing.map(basementWindow), [...windows, doorway]);
  windows.forEach((opening) => addWindow(kit, frame, opening, 6));
  wing.map(basementWindow).forEach((opening) => addWindow(kit, frame, opening, 3));
  addDoor(kit, frame, doorway);
  const pilasters = [0.62, 4.05, 8.25].flatMap((x) => [x, frame.width - x]);
  pilasters.forEach((x) => addPilaster(kit, frame, x));
}

function addGableEnd(kit: Kit, frame: FacadeFrame): void {
  const middle = frame.width / 2;
  const columns = [middle - 5.1, middle, middle + 5.1];
  const windows = columns.flatMap(storeyWindows);
  const basement = [middle - 5.1, middle + 5.1].map(basementWindow);
  addMasonry(kit, frame, basement, windows);
  windows.forEach((opening) => addWindow(kit, frame, opening, 6));
  basement.forEach((opening) => addWindow(kit, frame, opening, 3));
  [0.68, frame.width - 0.68].forEach((x) => addPilaster(kit, frame, x));
  kit.add("smoothStone", new BoxGeometry(frame.width - 2.6, 0.32, 0.1), placedIn(frame, middle, 6.95, 0.03));
  addPediment(kit, frame, { base: H.eaves, apex: H.ridge, material: "smoothStone", tympanum: "ashlar" });
}

const windowAt = (x: number, bottom: number): Opening => ({ x, bottom, width: WINDOW.width, height: WINDOW.height });
const storeyWindows = (x: number): Opening[] => [windowAt(x, WINDOW.lowerSill), windowAt(x, WINDOW.upperSill)];
const basementWindow = (x: number): Opening => ({ x, bottom: 0.65, width: 1.3, height: 1.1 });

function addMasonry(kit: Kit, frame: FacadeFrame, basement: readonly Opening[], upper: readonly Opening[]): void {
  const { width, matrix } = frame;
  kit.add("smoothStone", wallGeometry({ width, bottom: -1.5, top: H.basement, openings: basement, reveal: REVEAL + 0.1 }), matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, 0.12)));
  kit.add("ashlar", wallGeometry({ width, bottom: H.basement, top: H.entablature + 0.1, openings: upper, reveal: REVEAL }), matrix);
}

function addPilaster(kit: Kit, frame: FacadeFrame, x: number): void {
  const top = H.entablature;
  const shaft = top - H.basement - 0.5;
  kit.add("smoothStone", new BoxGeometry(PILASTER.width, shaft, PILASTER.depth), placedIn(frame, x, H.basement + shaft / 2, PILASTER.depth / 2));
  kit.add("smoothStone", new BoxGeometry(PILASTER.width + 0.12, 0.16, PILASTER.depth + 0.08), placedIn(frame, x, top - 0.42, PILASTER.depth / 2 + 0.03));
  kit.add("smoothStone", new BoxGeometry(PILASTER.width + 0.28, 0.34, PILASTER.depth + 0.18), placedIn(frame, x, top - 0.17, PILASTER.depth / 2 + 0.07));
}

function addWindow(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening, rows: number): void {
  const back = -REVEAL + 0.04;
  const centerY = bottom + height / 2;
  const at = (dx: number, y: number, z: number): Matrix4 => placedIn(frame, x + dx, y, z);
  kit.add("glass", new BoxGeometry(width, height, 0.02), at(0, centerY, back - 0.05));
  const border = 0.09;
  for (const side of [-1, 1]) kit.add("sash", new BoxGeometry(border, height, 0.1), at((side * (width - border)) / 2, centerY, back));
  for (const y of [bottom + border / 2, bottom + height - border / 2]) kit.add("sash", new BoxGeometry(width, border, 0.1), at(0, y, back));
  for (let row = 1; row < rows; row++) {
    const isMeetingRail = rows > 3 && row === rows / 2;
    kit.add("sash", new BoxGeometry(width, isMeetingRail ? 0.075 : 0.034, isMeetingRail ? 0.09 : 0.04), at(0, bottom + (height * row) / rows, back));
  }
  for (let column = 1; column < 4; column++) kit.add("sash", new BoxGeometry(0.034, height, 0.04), at(-width / 2 + (width * column) / 4, centerY, back));
  if (rows > 3) kit.add("curtain", new BoxGeometry(width - 0.1, height * 0.42, 0.015), at(0, bottom + height * 0.77, back - 0.035));
  kit.add("smoothStone", new BoxGeometry(width + 0.3, 0.17, 0.34), at(0, bottom - 0.085, -0.03));
  kit.add("smoothStone", new BoxGeometry(width + 0.36, 0.34, 0.05), at(0, bottom + height + 0.17, 0.005));
}

function addDoor(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  kit.add("door", new BoxGeometry(width, height, 0.08), placedIn(frame, x, bottom + height / 2, -REVEAL));
  for (const side of [-1, 1]) {
    for (const [y, size] of [[0.22, 0.28], [0.52, 0.24], [0.83, 0.24]] as const) {
      kit.add("door", new BoxGeometry(width * 0.34, height * size, 0.05), placedIn(frame, x + side * width * 0.24, bottom + height * y, -REVEAL + 0.05));
    }
  }
  for (const side of [-1, 1]) kit.add("smoothStone", new BoxGeometry(0.24, height + 0.24, 0.1), placedIn(frame, x + side * (width / 2 + 0.12), bottom + height / 2 + 0.12, 0.03));
  kit.add("smoothStone", new BoxGeometry(width + 0.7, 0.34, 0.16), placedIn(frame, x, bottom + height + 0.3, 0.05));
}

function addBodyTrim(kit: Kit): void {
  const path = rectanglePath(0, 0, BODY.x, BODY.z);
  kit.add("smoothStone", sweepGeometry({ path, closed: true, profile: ENTABLATURE_PROFILE }));
  kit.add("smoothStone", sweepGeometry({
    path,
    closed: true,
    profile: [{ out: 0.12, y: 1.82 }, { out: 0.24, y: 1.84 }, { out: 0.24, y: 2.08 }, { out: 0, y: 2.2 }],
  }));
}

type PedimentSpec = Readonly<{ base: number; apex: number; material: OldCapitolMaterial; tympanum: OldCapitolMaterial }>;

function addPediment(kit: Kit, frame: FacadeFrame, { base, apex, material, tympanum }: PedimentSpec): void {
  const half = frame.width / 2 + EAVE_OVERHANG;
  const middle = frame.width / 2;
  const triangle = new Shape();
  triangle.moveTo(-middle, 0);
  triangle.lineTo(middle, 0);
  triangle.lineTo(0, ((apex - base) * middle) / half);
  kit.add(tympanum, new ShapeGeometry(triangle), placedIn(frame, middle, base, 0.05));
  const slope = Math.atan2(apex - base, half);
  const length = Math.hypot(half, apex - base) + 0.1;
  for (const side of [-1, 1]) {
    for (const { drop, thick, out } of [{ drop: 0.1, thick: 0.2, out: 0.78 }, { drop: 0.29, thick: 0.18, out: 0.66 }, { drop: 0.48, thick: 0.2, out: 0.32 }]) {
      const placement = placedIn(frame, middle + (side * half) / 2, (base + apex) / 2, 0)
        .multiply(new Matrix4().makeRotationZ(-side * slope))
        .multiply(new Matrix4().makeTranslation(0, -drop + 0.06, out / 2));
      kit.add(material, new BoxGeometry(length, thick, out), placement);
    }
  }
}

function addMainRoof(kit: Kit): void {
  const [x, z] = [BODY.x / 2 + EAVE_OVERHANG + 0.05, BODY.z / 2 + EAVE_OVERHANG + 0.06];
  const [low, high] = [H.eaves + 0.04, H.ridge + 0.08];
  kit.add("roofMetal", quadsGeometry([
    [[x, low, z], [x, low, -z], [0, high, -z], [0, high, z]],
    [[-x, low, -z], [-x, low, z], [0, high, z], [0, high, -z]],
  ]));
  const seamCount = Math.floor((z * 2) / 0.62);
  const slope = Math.atan2(high - low, x);
  for (const side of [-1, 1]) {
    for (let index = 0; index <= seamCount; index++) {
      const placement = new Matrix4()
        .makeTranslation((side * x) / 2, (low + high) / 2 + 0.025, -z + (index * z * 2) / seamCount)
        .multiply(new Matrix4().makeRotationZ(-side * slope));
      kit.add("roofMetal", new BoxGeometry(Math.hypot(x, high - low), 0.06, 0.035), placement);
    }
  }
  for (const chimneyX of [-5.9, 5.9]) for (const chimneyZ of [-18.2, 18.2]) addChimney(kit, chimneyX, chimneyZ);
}

function addChimney(kit: Kit, x: number, z: number): void {
  kit.add("smoothStone", new BoxGeometry(1.45, 5, 1.05).translate(x, 16.3, z));
  kit.add("smoothStone", new BoxGeometry(1.65, 0.16, 1.25).translate(x, 18.2, z));
  kit.add("smoothStone", new BoxGeometry(1.75, 0.24, 1.35).translate(x, 18.92, z));
}

function addPortico(kit: Kit, side: 1 | -1): void {
  const wall = (side * BODY.x) / 2;
  const front = side * (BODY.x / 2 + PORTICO.depth);
  const half = PORTICO.width / 2;
  const westToEastEnds: readonly PlanPoint[] = side === 1
    ? [{ x: wall, z: -half }, { x: front, z: -half }, { x: front, z: half }, { x: wall, z: half }]
    : [{ x: wall, z: half }, { x: front, z: half }, { x: front, z: -half }, { x: wall, z: -half }];
  kit.add("paintedWood", sweepGeometry({ path: westToEastEnds, closed: false, profile: [{ out: -0.95, y: H.entablature }, ...ENTABLATURE_PROFILE] }));
  kit.add("paintedWood", boxBetween([Math.min(wall, front), 11.35, -half + 0.2], [Math.max(wall, front) - 0.2 * side, 11.5, half - 0.2]));

  const start = requirePresent(westToEastEnds[1], "portico front start");
  const end = requirePresent(westToEastEnds[2], "portico front end");
  addPediment(kit, facadeFrame(start, end), { base: H.eaves, apex: H.porticoRidge, material: "paintedWood", tympanum: "paintedWood" });
  addPorticoRoof(kit, side);

  kit.add("smoothStone", boxBetween([Math.min(wall, front + 0.35 * side), -1.5, -half - 0.35], [Math.max(wall, front + 0.35 * side), H.basement, half + 0.35]));
  for (const z of COLUMN_OFFSETS) addDoricColumn(kit, front - side * 0.62, z);
}

function addPorticoRoof(kit: Kit, side: 1 | -1): void {
  const half = PORTICO.width / 2 + EAVE_OVERHANG + 0.05;
  const outer = side * (BODY.x / 2 + PORTICO.depth + EAVE_OVERHANG + 0.06);
  const inner = side * 4.2;
  const [low, high] = [H.eaves + 0.05, H.porticoRidge + 0.09];
  const planes = [
    [[outer, low, half], [inner, low, half], [inner, high, 0], [outer, high, 0]],
    [[inner, low, -half], [outer, low, -half], [outer, high, 0], [inner, high, 0]],
  ] as const;
  kit.add("roofMetal", quadsGeometry(planes.map(([a, b, c, d]) => (side === 1 ? [a, d, c, b].reverse() : [a, b, c, d].reverse()) as never)));
}

function addDoricColumn(kit: Kit, x: number, z: number): void {
  const base = H.basement;
  const shaftHeight = H.entablature - base - 0.55;
  const at = new Matrix4().makeTranslation(x, base, z);
  kit.add("smoothStone", flutedShaft({ height: shaftHeight, bottomRadius: 0.57, topRadius: 0.46, flutes: 20 }), at);
  kit.add("smoothStone", turned([[0.45, 0], [0.47, 0.03], [0.46, 0.06], [0.49, 0.09], [0.62, 0.24], [0.64, 0.29], [0, 0.29]], 40), at.clone().multiply(new Matrix4().makeTranslation(0, shaftHeight - 0.02, 0)));
  kit.add("smoothStone", new BoxGeometry(1.36, 0.28, 1.36), at.clone().multiply(new Matrix4().makeTranslation(0, shaftHeight + 0.41, 0)));
}

function addEastSteps(kit: Kit): void {
  const steps = 13;
  const front = BODY.x / 2 + PORTICO.depth + 0.35;
  for (let index = 0; index < steps; index++) {
    const top = H.basement - ((index + 1) * H.basement) / (steps + 1);
    kit.add("smoothStone", boxBetween([front + index * 0.33, -1.5, -4.4], [front + (index + 1) * 0.33 + 0.03, top, 4.4]));
  }
  for (const side of [-1, 1]) {
    kit.add("smoothStone", boxBetween([front, -1.5, side === 1 ? 4.4 : -7.05], [front + 1.9, H.basement, side === 1 ? 7.05 : -4.4]));
  }
}

function addWestSteps(kit: Kit): void {
  const [steps, tread, ground] = [15, 0.19, -0.62];
  const front = -(BODY.x / 2 + PORTICO.depth + 0.35);
  for (let index = 0; index < steps; index++) {
    const top = H.basement - ((index + 1) * (H.basement - ground)) / steps;
    kit.add("smoothStone", boxBetween([front - (index + 1) * tread, -1.5, -5.4], [front - index * tread + 0.03, top, 5.4]));
  }
  for (const side of [-1, 1]) kit.add("smoothStone", boxBetween([front - 2.1, -1.5, side === 1 ? 5.4 : -7.05], [front, H.basement + 0.3, side === 1 ? 7.05 : -5.4]));
}

type BalustradeSpec = Readonly<{ path: readonly PlanPoint[]; closed: boolean; base: number; height: number; spacing: number; material: OldCapitolMaterial }>;

function addBalustrade(kit: Kit, { path, closed, base, height, spacing, material }: BalustradeSpec): void {
  const band = (half: number, y0: number, y1: number): void =>
    kit.add(material, sweepGeometry({ path, closed, profile: [{ out: -half, y: y0 }, { out: half, y: y0 }, { out: half, y: y1 }, { out: -half, y: y1 }, { out: -half, y: y0 }] }));
  band(0.13, base, base + height * 0.18);
  band(0.16, base + height * 0.84, base + height);
  const size = height * 0.66;
  const baluster = turned([[0.075, 0], [0.075, 0.08], [0.045, 0.14], [0.1, 0.36], [0.085, 0.5], [0.04, 0.82], [0.07, 0.9], [0.07, 1]].map(([r, y]) => [r! * (height / 0.95), y! * size] as const), 10);
  const edges = closed ? path.length : path.length - 1;
  for (let edge = 0; edge < edges; edge++) {
    const from = requirePresent(path[edge], "balustrade start");
    const to = requirePresent(path[(edge + 1) % path.length], "balustrade end");
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const count = Math.max(1, Math.round(length / spacing));
    for (let index = 0; index < count; index++) {
      const along = (index + 0.5) / count;
      kit.add(material, baluster, new Matrix4().makeTranslation(from.x + (to.x - from.x) * along, base + height * 0.18, from.z + (to.z - from.z) * along));
    }
    if (length > 2) kit.add(material, new BoxGeometry(0.34, height + 0.04, 0.34).translate(from.x, base + height / 2, from.z));
  }
}

function addTower(kit: Kit): void {
  addSquareStage(kit, { size: 9.3, bottom: 13.6, top: H.towerBase, cornice: 0.42, detail: "windows" });
  addBalustrade(kit, { path: rectanglePath(0, 0, 8.7, 8.7), closed: true, base: H.towerBase, height: 0.98, spacing: 0.29, material: "paintedWood" });
  addSquareStage(kit, { size: 6.7, bottom: H.towerBase, top: H.belfry, cornice: 0.4, detail: "louvers" });
  addDrum(kit);
  addDome(kit);
}

type StageSpec = Readonly<{ size: number; bottom: number; top: number; cornice: number; detail: "windows" | "louvers" }>;

function addSquareStage(kit: Kit, { size, bottom, top, cornice, detail }: StageSpec): void {
  const path = rectanglePath(0, 0, size, size);
  const wallTop = top - 0.62;
  path.forEach((start, index) => {
    const frame = facadeFrame(start, requirePresent(path[(index + 1) % path.length], "tower corner"));
    const openings = detail === "windows" ? [size / 2 - 2.35, size / 2 + 2.35].map((x) => ({ x, bottom: top - 2.05, width: 0.95, height: 1.15 })) : [];
    kit.add("paintedWood", wallGeometry({ width: size, bottom, top: wallTop + 0.05, openings, reveal: REVEAL }), frame.matrix);
    openings.forEach((opening) => addWindow(kit, frame, opening, 3));
    if (detail === "louvers") addLouvers(kit, frame, bottom, wallTop);
  });
  kit.add("paintedWood", sweepGeometry({
    path,
    closed: true,
    profile: [
      { out: 0.02, y: wallTop - 0.28 }, { out: 0.09, y: wallTop - 0.26 }, { out: 0.09, y: wallTop - 0.05 }, { out: 0.16, y: wallTop },
      { out: 0.18, y: wallTop + 0.2 }, { out: cornice - 0.08, y: wallTop + 0.28 }, { out: cornice - 0.08, y: top - 0.16 },
      { out: cornice, y: top - 0.08 }, { out: cornice, y: top }, { out: -size / 2, y: top + 0.02 },
    ],
  }));
}

function addLouvers(kit: Kit, frame: FacadeFrame, bottom: number, wallTop: number): void {
  const middle = frame.width / 2;
  const height = wallTop - bottom - 0.65;
  const centerY = bottom + 0.35 + height / 2;
  for (const x of [0.42, frame.width - 0.42]) kit.add("paintedWood", new BoxGeometry(0.72, wallTop - bottom, 0.12), placedIn(frame, x, (bottom + wallTop) / 2, 0.06));
  for (const side of [-1, 1]) {
    const x = middle + side * 0.47;
    kit.add("door", new BoxGeometry(0.86, height, 0.03), placedIn(frame, x, centerY, 0.02));
    for (const edge of [-1, 1]) kit.add("door", new BoxGeometry(0.08, height, 0.09), placedIn(frame, x + edge * 0.41, centerY, 0.05));
    const slats = Math.floor(height / 0.12);
    for (let index = 0; index < slats; index++) {
      const tilt = placedIn(frame, x, centerY - height / 2 + (index + 0.5) * (height / slats), 0.055).multiply(new Matrix4().makeRotationX(0.7));
      kit.add("door", new BoxGeometry(0.76, 0.1, 0.018), tilt);
    }
  }
}

function addDrum(kit: Kit): void {
  const octagon = regularPath(8, 2.15);
  const shaft = H.drum - H.belfry - 0.72;
  octagon.forEach((start, index) => {
    const frame = facadeFrame(start, requirePresent(octagon[(index + 1) % 8], "drum corner"));
    const opening: Opening = { x: frame.width / 2, bottom: H.belfry + 0.55, width: 0.8, height: 2.5 };
    kit.add("paintedWood", wallGeometry({ width: frame.width, bottom: H.belfry, top: H.drum + 0.1, openings: [opening], reveal: 0.2 }), frame.matrix);
    addWindow(kit, frame, opening, 6);
  });
  const ring = regularPath(8, 2.88);
  ring.forEach((start, index) => {
    const end = requirePresent(ring[(index + 1) % 8], "colonnade corner");
    for (const along of [0.22, 0.78]) addCorinthianColumn(kit, start.x + (end.x - start.x) * along, start.z + (end.z - start.z) * along, shaft);
  });
  kit.add("paintedWood", sweepGeometry({
    path: regularPath(8, 3.05),
    closed: true,
    profile: [
      { out: -1, y: H.drum }, { out: 0.05, y: H.drum }, { out: 0.05, y: H.drum + 0.3 }, { out: 0.1, y: H.drum + 0.32 }, { out: 0.1, y: H.drum + 0.66 },
      { out: 0.3, y: H.drum + 0.76 }, { out: 0.32, y: H.drum + 0.96 }, { out: 0.42, y: H.drum + 1.04 }, { out: 0.42, y: H.drum + 1.14 }, { out: -3, y: H.domeSpring },
    ],
  }));
}

function addCorinthianColumn(kit: Kit, x: number, z: number, shaft: number): void {
  const at = (y: number): Matrix4 => new Matrix4().makeTranslation(x, H.belfry + y, z);
  kit.add("paintedWood", turned([[0.25, 0], [0.25, 0.08], [0.21, 0.12], [0.23, 0.17], [0.18, 0.2]], 16), at(0));
  kit.add("paintedWood", flutedShaft({ height: shaft, bottomRadius: 0.175, topRadius: 0.145, flutes: 14 }), at(0.18));
  kit.add("paintedWood", turned([[0.15, 0], [0.18, 0.04], [0.15, 0.07], [0.21, 0.18], [0.17, 0.2], [0.25, 0.34], [0.2, 0.37], [0.29, 0.48], [0, 0.48]], 12), at(shaft + 0.16));
  kit.add("paintedWood", new BoxGeometry(0.52, 0.09, 0.52), at(shaft + 0.68));
}

function addDome(kit: Kit): void {
  const radius = 2.62;
  const rise = H.domeTop - H.domeSpring;
  kit.add("gold", turned([[radius + 0.12, 0], [radius + 0.12, 0.12], [radius, 0.16]], 64), new Matrix4().makeTranslation(0, H.domeSpring, 0));
  const shell = new SphereGeometry(radius, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, rise / radius, 1);
  kit.add("gold", shell, new Matrix4().makeTranslation(0, H.domeSpring + 0.05, 0));
  const ribs = 24;
  for (let index = 0; index < ribs; index++) kit.add("gold", ribGeometry(radius, rise), new Matrix4().makeTranslation(0, H.domeSpring + 0.05, 0).multiply(new Matrix4().makeRotationY((index / ribs) * Math.PI * 2)));
  const pole = H.flagpole - H.domeTop;
  kit.add("ironwork", new CylinderGeometry(0.035, 0.07, pole, 10).translate(0, H.domeTop + pole / 2, 0));
  kit.add("gold", new SphereGeometry(0.13, 16, 12).translate(0, H.flagpole, 0));
}

function ribGeometry(radius: number, rise: number): BufferGeometry {
  const steps = 14;
  const at = (step: number, lift: number, side: number): readonly [number, number, number] => {
    const angle = (step / steps) * (Math.PI / 2);
    return [Math.cos(angle) * (radius + lift), Math.sin(angle) * (rise + lift), side * 0.028];
  };
  return quadsGeometry(Array.from({ length: steps }, (_, step) => [
    [at(step, 0.035, 1), at(step, 0.035, -1), at(step + 1, 0.035, -1), at(step + 1, 0.035, 1)],
    [at(step, 0, 1), at(step, 0.035, 1), at(step + 1, 0.035, 1), at(step + 1, 0, 1)],
    [at(step, 0.035, -1), at(step, 0, -1), at(step + 1, 0, -1), at(step + 1, 0.035, -1)],
  ] as const).flat());
}
