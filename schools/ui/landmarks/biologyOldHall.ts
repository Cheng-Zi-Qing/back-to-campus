import { CylinderGeometry, Matrix4, SphereGeometry } from "three";
import { addBrickPilaster, addDeepCornice, addStoneDoorcase } from "../../../src/architecture/brickOrder";
import { addPediment, addQuoins } from "../../../src/architecture/classicalParts";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addSplayedLintel } from "../../../src/architecture/georgian";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { placedIn } from "../../../src/architecture/parts";
import { addHippedRoof, addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";

export const OLD_HALL: Plot = { x: [196.9, 242.4], z: [-113.2, -96.7] };

const STONE: FacadeMaterial = "castPanel";
const TRIM: FacadeMaterial = "tanPrecast";
const FOOT = -6;
const LEVEL = { ground: -2, course: 1.42, sillCourse: 6.2, cornice: 10.75, parapet: 12.9 } as const;
const STOREYS = { ground: { bottom: -1.74, height: 2.01 }, second: { bottom: 2.06, height: 2.58 }, third: { bottom: 6.46, height: 2.55 } } as const;
type Storey = keyof typeof STOREYS;
const WIDTH = { wide: 2.24, narrow: 1.32 } as const;
type Column = Readonly<{ x: number; kind: keyof typeof WIDTH; without?: readonly Storey[] }>;

const wide = (...spots: readonly number[]): readonly Column[] => spots.map((x) => ({ x, kind: "wide" }));
const DOOR_X = 31.65;
const COURTYARD_X = 13.85;
const COURTYARD_WINDOWS: readonly WindowSpot[] = [
  { opening: { x: COURTYARD_X, width: 2, bottom: 4.05, height: 2.9 }, panes: [2, 3] },
  { opening: { x: COURTYARD_X, width: 2, bottom: 8.07, height: 1.2 }, panes: [2, 1] },
];
const SIDE_COLUMNS = wide(2.85, 6.45, 10.05, 13.65);
const COLUMNS: Readonly<Record<Side, readonly Column[]>> = {
  north: [...wide(3, 6.6, 10.2, 13.75, 17.25, 20.8, 24.4, 38.9, 42.4), { x: 28.15, kind: "narrow" }, { x: 35.2, kind: "narrow" }, { x: DOOR_X, kind: "wide", without: ["ground"] }],
  east: SIDE_COLUMNS,
  west: SIDE_COLUMNS,
  south: [...wide(3.1, 6.6, 21.1, 24.7, 28.25, 35.3, 38.9, 42.5), { x: 10.3, kind: "narrow" }, { x: 17.35, kind: "narrow" }, { x: COURTYARD_X, kind: "wide", without: ["ground", "second", "third"] }],
};
const SIDES = ["north", "east", "south", "west"] as const;

export function addOldHall(kit: Kit): void {
  for (const side of SIDES) addStoneSide(kit, frameOf(OLD_HALL, side), COLUMNS[side], side === "south" ? COURTYARD_WINDOWS : []);
  addFlatTop(kit, { outline: cornersOf(OLD_HALL), top: LEVEL.parapet, drop: 0.25, wall: STONE, trim: TRIM });
  addPavilion(kit, frameOf(OLD_HALL, "north"));
  addCrest(kit, frameOf(OLD_HALL, "north"), DOOR_X);
  addCourtyardFront(kit, frameOf(OLD_HALL, "south"));
  addRoofGear(kit);
}

function spotsOf(columns: readonly Column[]): readonly WindowSpot[] {
  return columns.flatMap(({ x, kind, without = [] }) => (Object.keys(STOREYS) as Storey[]).filter((storey) => !without.includes(storey)).map((storey): WindowSpot => ({ opening: { x, width: WIDTH[kind], ...STOREYS[storey] }, panes: [kind === "wide" ? 2 : 1, storey === "ground" ? 2 : 3] })));
}

function addStoneSide(kit: Kit, frame: FacadeFrame, columns: readonly Column[], more: readonly WindowSpot[]): void {
  const band = (bottom: number, top: number, front: number, material: FacadeMaterial = TRIM): void => addBox(kit, frame, material, { x: frame.width / 2, bottom, top, width: frame.width + 2 * front, back: 0, front });
  addWindowedWall(kit, frame, { foot: FOOT, top: LEVEL.parapet, windows: [...spotsOf(columns), ...more], wall: STONE, trim: STONE, frameMaterial: "tanPrecast" });
  band(FOOT, LEVEL.ground - 0.12, 0.16, "formedConcrete");
  band(LEVEL.ground - 0.12, LEVEL.ground, 0.22);
  band(LEVEL.course, LEVEL.course + 0.3, 0.32);
  band(LEVEL.course - 0.12, LEVEL.course, 0.14);
  band(LEVEL.sillCourse, LEVEL.sillCourse + 0.16, 0.1);
  band(LEVEL.cornice - 0.75, LEVEL.cornice - 0.62, 0.08);
  addDeepCornice(kit, frame, { left: -0.85, right: frame.width + 0.85, bottom: LEVEL.cornice, top: LEVEL.cornice + 1.2, reach: 0.85, back: 0, stone: TRIM, coping: "tanPrecast" });
  for (const corner of ["start", "end"] as const) addQuoins(kit, frame, { corner, bottom: 1.85, top: LEVEL.cornice - 0.8, pitch: 0.5, high: 0.4, width: 1.15, out: 0.11, stone: STONE });
  addRustication(kit, frame, columns);
  for (const { x } of columns) addBox(kit, frame, TRIM, { x: x + 1.78, bottom: LEVEL.cornice + 1.2, top: LEVEL.parapet + 0.12, width: 0.95, back: -0.1, front: 0.12 });
}

const COURSE = { pitch: 0.43, high: 0.34, out: 0.11 } as const;

function addRustication(kit: Kit, frame: FacadeFrame, columns: readonly Column[]): void {
  const openings = columns.filter(({ without = [] }) => !without.includes("ground"));
  const blocked = [...openings.map(({ x, kind }) => [x - WIDTH[kind] / 2 - 0.14, x + WIDTH[kind] / 2 + 0.14] as const), ...columns.filter((column) => !openings.includes(column)).map(({ x }) => [x - 1.8, x + 1.8] as const)].toSorted(([a], [b]) => a - b);
  const starts = [0, ...blocked.map(([, right]) => right)];
  const ends = [...blocked.map(([left]) => left), frame.width];
  for (const [index, left] of starts.entries()) {
    const right = ends[index] ?? left;
    if (right - left < 0.3) continue;
    for (let level: number = LEVEL.ground; level + COURSE.high < LEVEL.course - 0.1; level += COURSE.pitch) addBox(kit, frame, STONE, { x: (left + right) / 2, bottom: level, top: level + COURSE.high, width: right - left, back: 0, front: COURSE.out });
  }
  for (const { x, kind } of openings) addSplayedLintel(kit, frame, { x, bottom: 0.4, width: WIDTH[kind], high: 0.85, splay: 0.45, stone: STONE });
}

const DOOR_FLOOR = -2.9;
const PILASTERS = [26.75, 29.8, 33.65, 36.7];

function addPilasters(kit: Kit, frame: FacadeFrame, spots: readonly number[]): void {
  for (const x of spots) addBrickPilaster(kit, frame, { x, width: 0.78, foot: 1.72, shaft: 2.25, neck: 9.55, top: 10.2, out: 0.34, brick: STONE, stone: TRIM });
  const [left, right] = [Math.min(...spots), Math.max(...spots)];
  addBox(kit, frame, STONE, { x: (left + right) / 2, bottom: 10.2, top: LEVEL.cornice, width: right - left + 1.05, back: 0, front: 0.36 });
}

function addPavilion(kit: Kit, frame: FacadeFrame): void {
  addPilasters(kit, frame, PILASTERS);
  addPediment(kit, frame, { x: DOOR_X, base: 4.95, peak: 5.95, width: 3.3, out: 0.42, shape: "arc", stone: TRIM });
  for (const side of [-1, 1]) addBox(kit, frame, TRIM, { x: DOOR_X + side * 1.35, bottom: 1.72, top: 4.95, width: 0.3, back: 0, front: 0.16 });
  addEntrance(kit, frame, DOOR_X);
  addStoneDoorcase(kit, frame, { x: DOOR_X, floor: DOOR_FLOOR, opening: { width: 2.1, height: 3.4 }, architrave: 0.42, shelf: 1.72, out: 0.36, stone: TRIM });
  addMedallion(kit, frame, { x: DOOR_X, y: 2.15, radius: 0.42, out: 0.55 });
}

function addEntrance(kit: Kit, frame: FacadeFrame, x: number): void {
  addBox(kit, frame, "interior", { x, bottom: DOOR_FLOOR, top: 0.5, width: 2.1, back: 0, front: 0.03 });
  addCurtain(kit, frame, { left: x - 1.05, right: x + 1.05, bottom: DOOR_FLOOR, top: 0.5, columns: 2, rows: 1, frameMaterial: "bronze" });
  addGlassDoors(kit, frame, { x, floor: DOOR_FLOOR, frameMaterial: "bronze" });
}

function addMedallion(kit: Kit, frame: FacadeFrame, { x, y, radius, out }: Readonly<{ x: number; y: number; radius: number; out: number }>): void {
  kit.add(TRIM, new SphereGeometry(1, 16, 10), placedIn(frame, x, y, out).multiply(new Matrix4().makeScale(radius * 0.8, radius, 0.16)));
  for (const side of [-1, 1]) for (const [reach, size] of [[1.35, 0.5], [2.15, 0.36]] as const) {
    kit.add(TRIM, new CylinderGeometry(radius * size, radius * size, 0.22, 16), placedIn(frame, x + side * reach * radius, y - radius * (1 - size), out).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  }
}

function addCrest(kit: Kit, frame: FacadeFrame, x: number): void {
  addBox(kit, frame, TRIM, { x, bottom: LEVEL.parapet - 0.1, top: LEVEL.parapet + 0.4, width: 2.6, back: -0.4, front: 0.15 });
  addMedallion(kit, frame, { x, y: LEVEL.parapet + 0.85, radius: 0.5, out: -0.1 });
}

const COURTYARD_COLUMN = { reach: 1.62, radius: 0.2, top: 0.2 } as const;

function addCourtyardFront(kit: Kit, frame: FacadeFrame): void {
  const x = COURTYARD_X;
  addPilasters(kit, frame, [x - 4.9, x - 1.85, x + 1.85, x + 4.9]);
  addBox(kit, frame, TRIM, { x, bottom: 7.05, top: 7.95, width: 2.2, back: 0, front: 0.1 });
  addEntrance(kit, frame, x);
  for (const side of [-1, 1]) {
    const at = x + side * COURTYARD_COLUMN.reach;
    const { radius, top } = COURTYARD_COLUMN;
    addBox(kit, frame, "formedConcrete", { x: at, bottom: FOOT, top: -2.2, width: 0.62, back: 0, front: 0.62 });
    kit.add("formedConcrete", new CylinderGeometry(radius * 0.88, radius, top + 2.2, 20), placedIn(frame, at, (top - 2.2) / 2, 0.32));
    addBox(kit, frame, "formedConcrete", { x: at, bottom: top, top: top + 0.22, width: 0.56, back: 0, front: 0.6 });
    addBox(kit, frame, TRIM, { x: x + side * 1.4, bottom: LEVEL.parapet, top: LEVEL.parapet + 0.45, width: 1.7, back: -0.35, front: 0.12 });
  }
  addMedallion(kit, frame, { x, y: 13.95, radius: 0.85, out: 0 });
}

const ROOF = 12.65;
const PENTHOUSE: Plot = { x: [207, 229], z: [-111, -101] };
const STACKS = { x: 200, z: [-108.7, -106.2, -103.8, -101.3], radius: 0.6, top: 15.6 } as const;

function addRoofGear(kit: Kit): void {
  addHippedRoof(kit, { base: cornersOf({ x: [198.5, 240.4], z: [-111.6, -100.6] }), crown: cornersOf({ x: [202, 233], z: [-106.1, -106.1] }), eaves: ROOF, top: 13.95, material: "darkRoof" });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: ROOF, top: 14.5, drop: 0.08, wall: "lightMetal", coping: "lightMetal" });
  addPitchedRoof(kit, { plot: PENTHOUSE, ridge: "x", eaves: 14.5, peak: 15.4, overhang: 0.15, material: "lightMetal" });
  for (const z of STACKS.z) for (const { radius, bottom, top } of [{ radius: STACKS.radius, bottom: ROOF, top: STACKS.top }, { radius: STACKS.radius + 0.18, bottom: STACKS.top - 1.1, top: STACKS.top - 0.35 }]) {
    kit.add("lightMetal", new CylinderGeometry(radius * 0.94, radius, top - bottom, 20), new Matrix4().makeTranslation(STACKS.x, (bottom + top) / 2, z));
  }
}
