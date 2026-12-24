import { BoxGeometry, Matrix4 } from "three";
import { addBox, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addRidgeRoof } from "../../../src/architecture/romanesque";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";

export const UNION_HALL: Plot = { x: [-160.3, -142], z: [-246.1, -205] };
const BRICK = "redBrick";
const STONE = "smoothStone";
const LEVEL = { grade: -13.1, plinth: -12.3, beltLow: -8.3, beltHigh: -7.3, capital: 0, cornice: 2, cornerTop: 2.45, parapet: 3.1 } as const;
const ROOF = { eaves: 3.9, peak: 6.8, north: -244.6, south: -207, west: -159.6, east: -144.7, inset: 6.5 } as const;
const END_BAY = 5.3;
const MIDDLE_BAYS = 9;
const WINDOWS = { ground: { bottom: -11.7, height: 2.3, width: 1.05 }, lower: { bottom: -6.9, height: 2, width: 1.05 }, upper: { bottom: -3.5, height: 2.6, width: 1.05 } } as const;
const DOORWAY = { half: 2.3, front: 1.5, top: -6.3, floor: -11.9 } as const;
const STAIR = { steps: 7, tread: 0.32 } as const;
const PILASTER = { width: 0.72, out: 0.24 } as const;
const COURSE = 0.42;

type Bays = Readonly<{ windows: readonly number[]; pilasters: readonly number[] }>;

export function hallBays(length: number): Bays {
  const step = (length - 2 * END_BAY) / MIDDLE_BAYS;
  const middle = Array.from({ length: MIDDLE_BAYS }, (_, index) => END_BAY + (index + 0.5) * step);
  const piers = Array.from({ length: MIDDLE_BAYS + 1 }, (_, index) => END_BAY + index * step);
  const ends = [END_BAY / 2, length - END_BAY / 2];
  return { windows: [...middle, ...ends], pilasters: [...piers, ...ends.flatMap((x) => [x - 1.35, x + 1.35])] };
}

export function addUnionHall(kit: Kit, foot: number): void {
  const front = frameOf(UNION_HALL, "east");
  const isBesideDoor = (x: number): boolean => Math.abs(x - front.width / 2) > DOORWAY.half;
  addClassicalWall(kit, front, { foot, hasGroundWindow: isBesideDoor });
  addClassicalWall(kit, frameOf(UNION_HALL, "north"), { foot, hasGroundWindow: () => true });
  for (const side of ["south", "west"] as const) addWindowedWall(kit, frameOf(UNION_HALL, side), { foot, top: LEVEL.parapet, wall: BRICK, trim: STONE, windows: [] });
  addFlatTop(kit, { outline: cornersOf(UNION_HALL), top: LEVEL.parapet, drop: 0.6, wall: BRICK, trim: STONE });
  addRoof(kit);
  addDoorway(kit, front, foot);
}

function addClassicalWall(kit: Kit, frame: FacadeFrame, { foot, hasGroundWindow }: Readonly<{ foot: number; hasGroundWindow: (x: number) => boolean }>): void {
  const { windows, pilasters } = frame.width > 30 ? hallBays(frame.width) : { windows: [0.2, 0.5, 0.8].map((share) => share * frame.width), pilasters: [0.05, 0.35, 0.65, 0.95].map((share) => share * frame.width) };
  const spots = windows.flatMap((x): WindowSpot[] => {
    const at = ({ bottom, height, width }: (typeof WINDOWS)[keyof typeof WINDOWS], rows: number): WindowSpot => ({ opening: { x, bottom, height, width }, panes: [2, rows] });
    return [at(WINDOWS.lower, 2), at(WINDOWS.upper, 3), ...(hasGroundWindow(x) ? [at(WINDOWS.ground, 2)] : [])];
  });
  addWindowedWall(kit, frame, { foot, top: LEVEL.parapet, wall: BRICK, trim: STONE, windows: spots });
  const band = (bottom: number, top: number, front: number): void => addBox(kit, frame, STONE, { x: frame.width / 2, bottom, top, width: frame.width + 2 * front, back: -0.02, front });
  band(foot, LEVEL.plinth, 0.12);
  band(LEVEL.beltLow, LEVEL.beltLow + 0.65, 0.16);
  band(LEVEL.beltLow + 0.65, LEVEL.beltHigh, 0.3);
  band(LEVEL.capital, LEVEL.cornice, 0.2);
  band(LEVEL.capital + 0.7, LEVEL.capital + 0.82, 0.28);
  band(LEVEL.cornice, LEVEL.cornice + 0.2, 0.5);
  band(LEVEL.cornice + 0.2, LEVEL.cornerTop, 0.85);
  for (const x of pilasters) addPilaster(kit, frame, x);
  for (const x of windows) {
    addBox(kit, frame, STONE, { x, bottom: -4.45, top: -3.95, width: 0.55, back: 0, front: 0.06 });
    addBox(kit, frame, STONE, { x, bottom: LEVEL.cornerTop + 0.12, top: LEVEL.parapet - 0.2, width: 1.5, back: 0, front: 0.05 });
  }
  addRustication(kit, frame, hasGroundWindow, windows);
  for (const x of [0.45, END_BAY, frame.width - END_BAY, frame.width - 0.45]) if (x < frame.width / 2 - 3 || x > frame.width / 2 + 3) addQuoins(kit, frame, x);
}

function addPilaster(kit: Kit, frame: FacadeFrame, x: number): void {
  const { width, out } = PILASTER;
  addBox(kit, frame, STONE, { x, bottom: LEVEL.beltHigh, top: LEVEL.capital, width, back: 0, front: out });
  addBox(kit, frame, STONE, { x, bottom: LEVEL.beltHigh, top: LEVEL.beltHigh + 0.35, width: width + 0.2, back: 0, front: out + 0.1 });
  addBox(kit, frame, STONE, { x, bottom: LEVEL.capital - 0.4, top: LEVEL.capital, width: width + 0.2, back: 0, front: out + 0.1 });
}

function addQuoins(kit: Kit, frame: FacadeFrame, x: number): void {
  const count = Math.floor((LEVEL.beltLow - LEVEL.plinth) / COURSE);
  for (let index = 0; index < count; index++) addBox(kit, frame, STONE, { x, bottom: LEVEL.plinth + index * COURSE + 0.03, top: LEVEL.plinth + (index + 1) * COURSE - 0.03, width: index % 2 === 0 ? 0.9 : 0.62, back: 0, front: 0.1 });
}

function addRustication(kit: Kit, frame: FacadeFrame, hasWindow: (x: number) => boolean, windows: readonly number[]): void {
  const glazed = windows.filter(hasWindow).sort((a, b) => a - b);
  const half = WINDOWS.ground.width / 2 + 0.2;
  const edges = [0, ...glazed.flatMap((x) => [x - half, x + half]), frame.width];
  const count = Math.floor((LEVEL.beltLow - LEVEL.plinth) / COURSE);
  for (let pier = 0; pier < edges.length; pier += 2) {
    const [left = 0, right = 0] = [edges[pier], edges[pier + 1]];
    if (right - left < 0.3) continue;
    for (let index = 0; index < count; index++) addBox(kit, frame, BRICK, { x: (left + right) / 2, bottom: LEVEL.plinth + index * COURSE + 0.03, top: LEVEL.plinth + (index + 1) * COURSE - 0.03, width: right - left, back: 0, front: 0.05 });
  }
}

function addRoof(kit: Kit): void {
  const { eaves, peak, north, south, west, east, inset } = ROOF;
  const path = [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }] as const;
  const middle = (west + east) / 2;
  kit.add(BRICK, sweepGeometry({ path, closed: true, profile: [{ out: 0, y: LEVEL.cornice }, { out: 0, y: eaves }] }));
  addRidgeRoof(kit, { corners: path, ridge: [{ x: middle, z: north + inset }, { x: middle, z: south - inset }], eaves, peak, material: "copper" });
  for (const z of [-213, -232]) {
    const block = (material: FacadeMaterial, size: number, bottom: number, top: number): void => kit.add(material, new BoxGeometry(size, top - bottom, size), new Matrix4().makeTranslation(middle - 1.5, (bottom + top) / 2, z));
    block(BRICK, 1.4, eaves, peak + 1.3);
    block(STONE, 1.65, peak + 1.3, peak + 1.5);
  }
}

function addDoorway(kit: Kit, frame: FacadeFrame, foot: number): void {
  const { half, front, top, floor } = DOORWAY;
  const middle = frame.width / 2;
  const stone = (x: number, width: number, bottom: number, high: number, out: number): void => addBox(kit, frame, STONE, { x: middle + x, bottom, top: high, width, back: 0, front: out });
  for (const side of [-1, 1]) stone(side * (half - 0.45), 0.9, foot, top - 1.3, front);
  stone(0, 2 * half, -9.1, top - 1.3, front);
  stone(0, 2 * half + 0.5, top - 1.3, top - 1, front + 0.22);
  for (let post = 0; post < 7; post++) stone(-half + 0.35 + (post * (2 * half - 0.7)) / 6, post % 6 === 0 ? 0.6 : 0.22, top - 1, top - 0.2, front - 0.05);
  stone(0, 2 * half + 0.1, top - 0.2, top, front + 0.05);
  addBox(kit, frame, "door", { x: middle, bottom: floor, top: -9.1, width: 2 * half - 1.8, back: 0.06, front: 0.12 });
  addGlassDoors(kit, frame, { x: middle, floor, glass: "glass" });
  for (const x of [-0.75, 0, 0.75]) addBox(kit, frame, "bronze", { x: middle + x, bottom: floor + 2.5, top: -9.15, width: 0.08, back: 0.12, front: 0.24 });
  addBox(kit, frame, "concrete", { x: middle, bottom: foot, top: floor, width: 2 * half, back: 0, front: front + 1.1 });
  for (let step = 1; step < STAIR.steps; step++) addBox(kit, frame, "concrete", { x: middle, bottom: foot, top: floor - (step * (floor - LEVEL.grade)) / STAIR.steps, width: 2 * half, back: front + 1.1, front: front + 1.1 + step * STAIR.tread });
}

const FRONT_X = UNION_HALL.x[1];
const DOOR_Z = (UNION_HALL.z[0] + UNION_HALL.z[1]) / 2;
export const HALL_DOOR = { x: FRONT_X, z: DOOR_Z, floor: DOORWAY.floor, landing: FRONT_X + DOORWAY.front + 1.1, foot: FRONT_X + DOORWAY.front + 1.1 + STAIR.steps * STAIR.tread, grade: LEVEL.grade, width: 2 * DOORWAY.half } as const;
