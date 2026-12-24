import { BoxGeometry, ExtrudeGeometry, Matrix4, Shape } from "three";
import type { BufferGeometry } from "three";
import { addModillionCornice, addRoundWindow, CORNICE_REACH } from "../../../src/architecture/classicalParts";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { placedIn, sweepGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addHalseySteps, HALSEY_DOOR, HALSEY_MAIN, halseyStepWall } from "./halseySteps";

export const HALSEY_ID = 119109777;
const BRICK = "brownBrick";
const STONE = "smoothStone";
const FOOT = -15;
export const HALSEY_LEVELS = { eaves: 4.9, peak: 9.35, belt: -2.75, waterTable: -5.95 } as const;
const TOWER: Plot = { x: [-93.3, -86], z: [-158, -147.7] };
const TOWER_TOP = 1.9;
const WING: Plot = { x: [-109.6, -92.4], z: [-191.7, -148.8] };
const WING_TOP = -2.45;
const STAIR_BLOCK: Plot = { x: [-93, -90.3], z: [-193.9, -184.9] };
const CHIMNEY: Plot = { x: [-70, -68], z: [-169.6, -167] };

const BAY = 4.55;
const SIDE_BAY = 4.8;
const HALL_WINDOW = { sill: -0.1, height: 3.3, width: 2.1, transom: 2.05 } as const;
const LOWER_WINDOW = { sill: -5.1, height: 2.3, width: 2 } as const;
const SMALL_WINDOW = { x: 5.8, sill: -4.4, height: 1.3, width: 0.6 } as const;
const DIAMOND = { size: 0.62, level: -1.15 } as const;
const OCULUS = { y: 6.8, radius: 0.72, ring: 0.16 } as const;
const ENTRANCE = { width: 1.7, head: -2.9, jamb: 0.42 } as const;
const TOWER_SLOT = { x: 3.65, width: 2.1, floor: -9.25, lintel: -5.9, glass: -5.55, head: 0.4, deep: 0.8, columns: 3, rows: 7 } as const;
const PAIR = { apart: 1.1, width: 0.8, pitch: 5.15, rows: [{ sill: -6.35, height: 2.05 }, { sill: -9.85, height: 1.75 }] } as const;

export const halseyWalls: readonly Ring[] = [...[HALSEY_MAIN, TOWER, WING, STAIR_BLOCK].map(ringOf), halseyStepWall];

const front = frameOf(HALSEY_MAIN, "south");
export const HALSEY_LETTERS: Sign = {
  width: 2.5, height: 0.36, color: "#4a4640",
  lines: [{ text: "WOMENS GYMNASIUM", font: "600 96px Futura, 'Century Gothic', sans-serif", baseline: 106 }],
  matrix: placedIn(front, HALSEY_DOOR.x, -2.55, 0.42),
};

export function buildHalsey(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addGymnasium(kit);
  addEntranceTower(kit);
  addWing(kit);
  addParapetBlock(kit, { plot: STAIR_BLOCK, foot: FOOT, top: 1, drop: 0.3, wall: BRICK, coping: STONE });
  addParapetBlock(kit, { plot: CHIMNEY, foot: 4.5, top: 11, drop: 0.4, wall: BRICK, coping: "terracotta" });
  return kit.build();
}

export function bayMiddles(length: number, pitch: number): readonly number[] {
  const count = Math.floor((length - 2) / pitch);
  return Array.from({ length: count }, (_, index) => length / 2 + (index - (count - 1) / 2) * pitch);
}

const spot = (x: number, { sill, height, width }: Readonly<{ sill: number; height: number; width: number }>, panes: readonly [number, number]): WindowSpot => ({ opening: { x, bottom: sill, width, height }, panes });

function addGymnasium(kit: Kit): void {
  const { eaves, belt, waterTable } = HALSEY_LEVELS;
  for (const side of ["south", "east", "west", "north"] satisfies readonly Side[]) {
    const frame = frameOf(HALSEY_MAIN, side);
    const isGable = side === "south" || side === "north";
    const middles = bayMiddles(frame.width, isGable ? BAY : SIDE_BAY);
    const lower = side === "south" ? middles.filter((x) => Math.abs(x - HALSEY_DOOR.x) > 1) : middles;
    const extras = side === "south" ? [spot(SMALL_WINDOW.x, SMALL_WINDOW, [1, 2]), spot(middles[0] ?? 0, { sill: -7.6, height: 1, width: 2 }, [2, 1]), spot(middles[4] ?? 0, { sill: -6.95, height: 0.5, width: 2 }, [2, 1])] : [];
    const windows = [...middles.map((x) => spot(x, HALL_WINDOW, [3, 4])), ...lower.map((x) => spot(x, LOWER_WINDOW, [2, 2])), ...extras];
    addWindowedWall(kit, frame, { foot: FOOT, top: eaves, wall: BRICK, trim: STONE, windows });
    for (const x of middles) addHallBay(kit, frame, x);
    addPilasters(kit, frame, middles);
    addModillionCornice(kit, frame, { eaves, stone: STONE });
    if (isGable) addGable(kit, frame);
  }
  const band = (profile: readonly (readonly [out: number, y: number])[]): void => kit.add(STONE, sweepGeometry({ path: cornersOf(HALSEY_MAIN), closed: true, profile: profile.map(([out, y]) => ({ out, y })) }));
  band([[0, belt], [0.12, belt], [0.12, belt + 0.28], [0.26, belt + 0.38], [0.26, belt + 0.5], [0, belt + 0.58]]);
  band([[0, waterTable], [0.12, waterTable], [0.12, waterTable + 0.16], [0, waterTable + 0.26]]);
  addRoof(kit);
  addDoorway(kit);
  addHalseySteps(kit, front, { wall: BRICK, stone: STONE });
}

function addHallBay(kit: Kit, frame: FacadeFrame, x: number): void {
  const { sill, width, transom } = HALL_WINDOW;
  addBox(kit, frame, "sash", { x, bottom: sill + transom, top: sill + transom + 0.24, width, back: -0.26, front: -0.04 });
  addBox(kit, frame, STONE, { x, bottom: sill - 0.14, top: sill, width: width + 0.4, back: -0.02, front: 0.14 });
  addBox(kit, frame, BRICK, { x, bottom: DIAMOND.level - 0.68, top: DIAMOND.level + 0.68, width: width + 0.1, back: 0, front: 0.03 });
  kit.add("redBrick", new BoxGeometry(DIAMOND.size, DIAMOND.size, 0.05), placedIn(frame, x, DIAMOND.level, 0.03).multiply(new Matrix4().makeRotationZ(Math.PI / 4)));
}

function addPilasters(kit: Kit, frame: FacadeFrame, middles: readonly number[]): void {
  const top = HALSEY_LEVELS.eaves - CORNICE_REACH.down;
  const bottom = HALSEY_LEVELS.belt + 0.55;
  const between = middles.slice(1).map((x, index) => (x + (middles[index] ?? x)) / 2);
  for (const x of between) for (const { width, out } of [{ width: 1.7, out: 0.08 }, { width: 1.1, out: 0.15 }]) addBox(kit, frame, BRICK, { x, bottom, top, width, back: 0, front: out });
}

function rake(half: number, [raised, thick]: readonly [number, number]): Shape {
  const { eaves, peak } = HALSEY_LEVELS;
  const [low, high] = [eaves + raised, peak + raised];
  return new Shape().moveTo(-half, low).lineTo(0, high).lineTo(half, low).lineTo(half, low - thick).lineTo(0, high - thick).lineTo(-half, low - thick).lineTo(-half, low);
}

function addGable(kit: Kit, frame: FacadeFrame): void {
  const { eaves, peak } = HALSEY_LEVELS;
  const half = frame.width / 2;
  const wall = new Shape().moveTo(-half, eaves).lineTo(half, eaves).lineTo(0, peak).lineTo(-half, eaves);
  kit.add(BRICK, new ExtrudeGeometry(wall, { depth: 0.4, bevelEnabled: false }), placedIn(frame, half, 0, -0.4));
  for (const { raised, thick, out } of [{ raised: 0.2, thick: 0.2, out: CORNICE_REACH.out }, { raised: 0, thick: 0.28, out: 0.36 }]) {
    kit.add(STONE, new ExtrudeGeometry(rake(half + CORNICE_REACH.out, [raised, thick]), { depth: out + 0.3, bevelEnabled: false }), placedIn(frame, half, 0, -0.3));
  }
  addRoundWindow(kit, frame, { x: half, ...OCULUS, out: 0.1, stone: STONE });
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]] as const) {
    const reach = OCULUS.radius + OCULUS.ring;
    addBox(kit, frame, STONE, { x: half + dx * reach, bottom: OCULUS.y + dy * reach - 0.14, top: OCULUS.y + dy * reach + 0.14, width: 0.28, back: 0, front: 0.16 });
  }
}

function addRoof(kit: Kit): void {
  const deep = HALSEY_MAIN.z[1] - HALSEY_MAIN.z[0] + 2 * CORNICE_REACH.out;
  kit.add("roof", new ExtrudeGeometry(rake(front.width / 2 + CORNICE_REACH.out + 0.04, [0.26, 0.24]), { depth: deep, bevelEnabled: false }), placedIn(front, front.width / 2, 0, CORNICE_REACH.out - deep));
}

function addDoorway(kit: Kit): void {
  const { x, floor } = HALSEY_DOOR;
  const { width, head, jamb } = ENTRANCE;
  const box = (material: FacadeMaterial, offset: number, [bottom, top]: readonly [number, number], [wide, out]: readonly [number, number]): void => addBox(kit, front, material, { x: x + offset, bottom, top, width: wide, back: 0, front: out });
  box("bronze", 0, [floor, head], [width, 0.05]);
  box("glass", 0, [floor + 2.3, head - 0.08], [width - 0.16, 0.07]);
  for (const side of [-1, 1]) {
    box("glass", side * width * 0.24, [floor + 0.9, floor + 2.05], [width * 0.32, 0.07]);
    box(STONE, side * (width + jamb) / 2, [floor, head], [jamb, 0.3]);
  }
  box(STONE, 0, [head, -2.2], [width + 2 * jamb, 0.4]);
  box(STONE, 0, [-2.2, -1.95], [width + 2 * jamb + 0.5, 0.62]);
}

function addEntranceTower(kit: Kit): void {
  const { x, width, floor, lintel, glass, head, deep, columns, rows } = TOWER_SLOT;
  const frame = frameOf(TOWER, "south");
  addParapetBlock(kit, { plot: TOWER, foot: FOOT, top: TOWER_TOP, drop: 0.4, wall: STONE, coping: STONE, ownWalls: ["south"] });
  kit.add(STONE, wallGeometry({ width: frame.width, bottom: FOOT, top: TOWER_TOP, openings: [{ x, bottom: floor, width, height: head - floor }], reveal: deep }), frame.matrix);
  const box = (material: FacadeMaterial, offset: number, [bottom, top]: readonly [number, number], [wide, back, out]: readonly [number, number, number]): void => addBox(kit, frame, material, { x: x + offset, bottom, top, width: wide, back, front: out });
  box("glass", 0, [glass, head], [width, -deep, -0.32]);
  box(STONE, 0, [lintel, glass], [width, -deep, -0.1]);
  for (let column = 0; column <= columns; column++) box(STONE, (column / columns - 0.5) * width, [glass, head], [0.16, -deep, -0.14]);
  for (let row = 0; row <= rows; row++) box(STONE, 0, [glass + (row * (head - glass)) / rows - 0.09, glass + (row * (head - glass)) / rows + 0.09], [width, -deep, -0.16]);
  box("bronze", 0, [floor, lintel], [width, -deep, -deep + 0.06]);
  for (const side of [-1, 1]) box("glass", side * width * 0.24, [floor + 0.15, floor + 2.5], [width * 0.4, -deep, -deep + 0.09]);
  box("glass", 0, [floor + 2.65, lintel - 0.1], [width - 0.2, -deep, -deep + 0.09]);
  box(STONE, 0, [floor - 1, floor], [3.4, 0, 1.1]);
  box(STONE, 0, [floor - 1.2, floor - 0.16], [4, 0, 1.45]);
  for (const side of [-1, 1]) for (const offset of [1.55, 2.6]) {
    box(STONE, side * offset, [floor - 1, 0.75], [0.8, 0, 0.16]);
    box(STONE, side * offset, [-0.15, 0], [0.9, 0, 0.22]);
  }
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: 0.75, top: 1.05, width: frame.width + 0.3, back: 0, front: 0.22 });
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: 1.55, top: TOWER_TOP, width: frame.width + 0.7, back: 0, front: 0.4 });
}

function addWing(kit: Kit): void {
  const { apart, width, pitch, rows } = PAIR;
  for (const side of ["south", "west", "north", "east"] satisfies readonly Side[]) {
    const frame = frameOf(WING, side);
    const middles = side === "east" ? [] : bayMiddles(frame.width - (side === "south" ? 0.9 : 0), pitch);
    const windows = middles.flatMap((middle) => [-1, 1].flatMap((half) => rows.map((row) => spot(middle + (half * apart) / 2, { ...row, width }, [1, 4]))));
    addWindowedWall(kit, frame, { foot: FOOT, top: WING_TOP, wall: "redBrick", trim: STONE, windows, frameMaterial: "bronze" });
  }
  addFlatTop(kit, { outline: cornersOf(WING), top: WING_TOP, drop: 0.65, wall: "redBrick", trim: STONE });
}
