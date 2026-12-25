import type { BufferGeometry } from "three";
import { addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { offsetPath, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addSlabRoof, edgesOf } from "../../../src/architecture/slabRoof";
import type { SlabRoof } from "../../../src/architecture/slabRoof";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addPlazaSteps } from "./libraryPlazaSteps";

export const MAIN_LIBRARY_ID = 102239324;
const BRICK = "redBrick";
const CONCRETE = "precast";
const FOOT = -17;

const CROSS: readonly PlanPoint[] = [
  { x: -236.8, z: 174.5 }, { x: -202.5, z: 174.5 }, { x: -202.5, z: 171.6 }, { x: -182.5, z: 171.6 }, { x: -182.5, z: 174.5 }, { x: -144, z: 174.5 },
  { x: -144, z: 217 }, { x: -169.6, z: 217 }, { x: -169.6, z: 247.3 }, { x: -212.4, z: 247.3 }, { x: -212.4, z: 217 }, { x: -236.8, z: 217 },
];
const EDGE = { east: 5, south: 8, west: 11 } as const;
const SET_BACK = 1.2;
const ROOF: Omit<SlabRoof, "outline"> = { slab: { bottom: 5.7, top: 7.4, out: 2, surface: 6.55 }, storey: { bottom: 0.9, band: 0.45 }, slits: { sill: 2.4, height: 2.6, width: 0.4, pitch: 3.1 }, wall: BRICK, trim: CONCRETE };
const UNDER = offsetPath(CROSS, true, -SET_BACK);

const NORTH_EAST: Plot = { x: [-180, -146], z: [152, 176] };
const NORTH_WEST: Plot = { x: [-234, -204], z: [151.8, 176] };
const NORTH_FRONT: Plot = { x: [-204.5, -179.5], z: [150.3, 173] };
const SOUTH_EAST: Plot = { x: [-171, -146.3], z: [215.5, 240.4] };
const SOUTH_WEST: Plot = { x: [-235, -211], z: [215.5, 240.4] };
const PLANT_ROOM: Plot = { x: [-202, -183], z: [180.5, 231] };
const COOLING: Plot = { x: [-183, -171], z: [188.5, 202] };
const LOW_WINGS: readonly Readonly<{ plot: Plot; glazed: readonly Side[] }>[] = [
  { plot: NORTH_EAST, glazed: ["north", "east"] }, { plot: NORTH_WEST, glazed: ["north", "west"] }, { plot: SOUTH_EAST, glazed: ["east", "south"] }, { plot: SOUTH_WEST, glazed: ["south", "west"] },
];

const TOP = { wing: -1.4, northFront: 1.8, plant: 14 } as const;
const STRIP = { sills: [-5.8, -8.8, -11.5], height: 1.8, margin: 1.1, pitch: 2.75, width: 1.35 } as const;
const GRANITE_TOP = -11.75;
const PIERS = { count: 9, corner: 2.8, back: 3.1, front: 1.5, out: 1.7, foot: -9.6, plate: 0.45, floor: -12 } as const;
const FINS = { bays: 7, corner: 3.8, foot: -10.4, upper: { sill: -2.2, height: 2.7, width: 1.8 }, lower: { sill: -9.7, height: 5.4, width: 1.2 }, wide: 0.22, out: 0.75 } as const;
const EAST_DOOR = { floor: -13.35, z: 204, half: 4.2, head: -10.7, canopy: 2.6 } as const;
const NORTH_DOOR = { floor: -12, half: 4.4, head: -3.2 } as const;

const PLAZA = { edge: -200.4, level: -12.15, high: 1.05, thick: 0.35, north: 250.6, south: 264.8 } as const;
const GATE = { z: [258.9, 260.8] } as const;
const GARAGE = { z: [251.7, 258.6], floor: -16.95, head: -13.7 } as const;
const PARAPETS: readonly Plot[] = [[PLAZA.north, GATE.z[0]], [GATE.z[1], PLAZA.south]].map(([from = 0, to = 0]) => ({ x: [PLAZA.edge, PLAZA.edge + PLAZA.thick], z: [from, to] }));

export const mainLibraryWalls: readonly Ring[] = [...PARAPETS.map(ringOf), ...[...LOW_WINGS.map(({ plot }) => plot), NORTH_FRONT].map(ringOf), UNDER.map(({ x, z }) => [x, z] as const)];

export function buildMainLibrary(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addSlabRoof(kit, { ...ROOF, outline: CROSS });
  edgesOf(UNDER).forEach((frame, index) => addLowerWall(kit, frame, index));
  for (const wing of LOW_WINGS) addLowWing(kit, wing);
  addNorthFront(kit);
  for (const plot of [PLANT_ROOM, COOLING]) addParapetBlock(kit, { plot, foot: ROOF.slab.bottom, top: TOP.plant, drop: 0.3, wall: "metalPanel", coping: "metalPanel" });
  return kit.build();
}

export function buildLibraryPlaza(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  const mouth = frameOf({ x: [PLAZA.edge, PLAZA.edge + 1], z: GARAGE.z }, "west");
  const across = { x: mouth.width / 2, width: mouth.width };
  addBox(kit, mouth, "darkRoof", { ...across, bottom: GARAGE.floor, top: GARAGE.head, back: 0, front: 0.02 });
  addBox(kit, mouth, CONCRETE, { ...across, bottom: GARAGE.head, top: GARAGE.head + 0.35, back: 0, front: 0.06 });
  for (const plot of PARAPETS) for (const [material, bottom, top, over] of [[BRICK, PLAZA.level - 0.4, PLAZA.level + PLAZA.high, 0], [CONCRETE, PLAZA.level + PLAZA.high, PLAZA.level + PLAZA.high + 0.1, 0.05]] as const) {
    const frame = frameOf(plot, "west");
    addBox(kit, frame, material, { x: frame.width / 2, bottom, top, width: frame.width, back: -PLAZA.thick - over, front: over });
  }
  const gate = frameOf({ x: [PLAZA.edge, PLAZA.edge + PLAZA.thick], z: GATE.z }, "west");
  for (let bar = 0.06; bar < gate.width; bar += 0.13) addBox(kit, gate, "door", { x: bar, bottom: PLAZA.level, top: PLAZA.level + PLAZA.high, width: 0.03, back: -0.2, front: -0.17 });
  for (const height of [0.08, PLAZA.high]) addBox(kit, gate, "door", { x: gate.width / 2, bottom: PLAZA.level + height - 0.05, top: PLAZA.level + height, width: gate.width, back: -0.22, front: -0.15 });
  addPlazaSteps(kit);
  return kit.build();
}

function addLowerWall(kit: Kit, frame: FacadeFrame, index: number): void {
  if (index === EDGE.south) return addPierFront(kit, frame);
  if (index === EDGE.east || index === EDGE.west) {
    addFinnedFront(kit, frame);
    return addStreetDoor(kit, frame, index === EDGE.east ? (UNDER[EDGE.east + 1]?.z ?? 0) - EAST_DOOR.z : frame.width / 2);
  }
  addPlainWall(kit, frame, { bottom: FOOT, top: ROOF.storey.bottom, material: BRICK });
}

function addPierFront(kit: Kit, frame: FacadeFrame): void {
  const { count, corner, back, front, out, foot, plate, floor } = PIERS;
  const { width } = frame;
  const pitch = (width - 2 * corner) / count;
  addCurtain(kit, frame, { left: 0, right: width, bottom: floor, top: ROOF.storey.bottom, columns: 2 * count, rows: 5, frameMaterial: "door" });
  addPlainWall(kit, frame, { bottom: FOOT, top: floor, material: "concrete" });
  addPrism(kit, frame, { spots: [[-0.1, 0], [-0.1, out], [corner - 0.5, out], [corner, 0]], bottom: FOOT });
  addPrism(kit, frame, { spots: [[width - corner, 0], [width - corner + 0.5, out], [width + 0.1, out], [width + 0.1, 0]], bottom: FOOT });
  for (let index = 0; index < count; index++) {
    const x = corner + (index + 0.5) * pitch;
    addPrism(kit, frame, { spots: [[x - back / 2, 0], [x - front / 2, out], [x + front / 2, out], [x + back / 2, 0]], bottom: foot });
    addBox(kit, frame, CONCRETE, { x, bottom: foot - plate, top: foot, width: front + 0.3, back: 0, front: out + 0.05 });
    addBox(kit, frame, CONCRETE, { x, bottom: FOOT, top: foot - plate, width: 0.7, back: 0.2, front: 0.9 });
  }
  for (const side of [-1, 1]) addGlassDoors(kit, frame, { x: width / 2 + side * pitch / 2, floor });
}

type Prism = Readonly<{ spots: readonly (readonly [along: number, out: number])[]; bottom: number }>;

function addPrism(kit: Kit, frame: FacadeFrame, { spots, bottom }: Prism): void {
  const path = spots.map(([along, out]): PlanPoint => {
    const { elements } = placedIn(frame, along, 0, out);
    return { x: elements[12], z: elements[14] };
  });
  addWall(kit, { path: [...path].reverse(), closed: true, bottom, top: ROOF.storey.bottom, material: BRICK });
}

function addFinnedFront(kit: Kit, frame: FacadeFrame): void {
  const { bays, corner, foot, upper, lower, wide, out } = FINS;
  const pitch = (frame.width - 2 * corner) / bays;
  const middles = Array.from({ length: bays }, (_, index) => corner + (index + 0.5) * pitch);
  const windows = middles.flatMap((x): WindowSpot[] => [
    { opening: { x, bottom: upper.sill, width: upper.width, height: upper.height }, panes: [2, 2] },
    { opening: { x, bottom: lower.sill, width: lower.width, height: lower.height }, panes: [1, 4] },
  ]);
  addWindowedWall(kit, frame, { foot: FOOT, top: ROOF.storey.bottom, wall: BRICK, trim: CONCRETE, windows, frameMaterial: "lightMetal" });
  for (let fin = 0; fin <= bays; fin++) addBox(kit, frame, CONCRETE, { x: corner + fin * pitch, bottom: foot, top: ROOF.storey.bottom, width: wide, back: 0, front: out });
  for (const x of middles) for (const side of [-1, 1]) addBox(kit, frame, CONCRETE, { x: x + side * (lower.width / 2 + 0.25), bottom: foot, top: lower.sill + lower.height + 0.3, width: 0.14, back: 0, front: 0.4 });
  for (const x of [corner / 2 - 0.1, frame.width - corner / 2 + 0.1]) addBox(kit, frame, BRICK, { x, bottom: FOOT, top: ROOF.storey.bottom - 1.6, width: corner - 0.3, back: 0, front: SET_BACK + 0.15 });
}

function addStreetDoor(kit: Kit, frame: FacadeFrame, x: number): void {
  const { floor, half, head, canopy } = EAST_DOOR;
  addCurtain(kit, frame, { left: x - half, right: x + half, bottom: floor, top: head, columns: 6, rows: 2 });
  for (const side of [-1, 1]) addGlassDoors(kit, frame, { x: x + side * 1.4, floor });
  addBox(kit, frame, CONCRETE, { x, bottom: head, top: head + 0.35, width: 2 * half + 0.8, back: 0, front: canopy });
  addBox(kit, frame, "concrete", { x, bottom: FOOT, top: floor, width: 2 * half, back: 0, front: canopy });
  for (const side of [-1, 1]) addBox(kit, frame, BRICK, { x: x + side * (half + 0.25), bottom: FOOT, top: floor + 1.1, width: 0.4, back: 0, front: canopy });
}

export function stripWindows(length: number): readonly number[] {
  const { margin, pitch, width } = STRIP;
  const pairs = Math.floor((length - 2 * margin - 2 * width) / (2 * pitch)) + 1;
  return Array.from({ length: pairs }, (_, pair) => length / 2 + (pair - (pairs - 1) / 2) * 2 * pitch).flatMap((middle) => [middle - width / 2 - 0.1, middle + width / 2 + 0.1]);
}

function addStripWall(kit: Kit, frame: FacadeFrame, top: number): void {
  const { sills, height, margin, width } = STRIP;
  const windows = sills.flatMap((sill) => stripWindows(frame.width).map((x): WindowSpot => ({ opening: { x, bottom: sill, width, height }, panes: [2, 2] })));
  addWindowedWall(kit, frame, { foot: FOOT, top, wall: BRICK, trim: CONCRETE, windows, frameMaterial: "lightMetal" });
  const spots = stripWindows(frame.width);
  const edges = [margin, ...spots.flatMap((x) => [x - width / 2, x + width / 2]), frame.width - margin];
  for (const sill of sills) {
    for (let index = 0; index < edges.length; index += 2) {
      const [left = 0, right = 0] = [edges[index], edges[index + 1]];
      addBox(kit, frame, CONCRETE, { x: (left + right) / 2, bottom: sill, top: sill + height, width: Math.max(0.05, right - left), back: -0.02, front: 0.04 });
    }
    for (const level of [sill - 0.12, sill + height]) addBox(kit, frame, CONCRETE, { x: frame.width / 2, bottom: level, top: level + 0.12, width: frame.width - 2 * margin, back: -0.02, front: 0.1 });
  }
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: FOOT, top: GRANITE_TOP, width: frame.width + 0.1, back: 0, front: 0.05 });
}

const ALL_SIDES: readonly Side[] = ["north", "east", "south", "west"];

function addLowWing(kit: Kit, { plot, glazed }: (typeof LOW_WINGS)[number]): void {
  for (const side of ALL_SIDES) {
    if (glazed.includes(side)) addStripWall(kit, frameOf(plot, side), TOP.wing);
    else addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: TOP.wing, material: BRICK });
  }
  addFlatTop(kit, { outline: cornersOf(plot), top: TOP.wing, drop: 0.4, wall: BRICK, trim: CONCRETE });
}

function addNorthFront(kit: Kit): void {
  const { floor, half, head } = NORTH_DOOR;
  addParapetBlock(kit, { plot: NORTH_FRONT, foot: FOOT, top: TOP.northFront, drop: 0.4, wall: BRICK, coping: CONCRETE });
  const frame = frameOf(NORTH_FRONT, "north");
  const middle = frame.width / 2;
  addCurtain(kit, frame, { left: middle - half, right: middle + half, bottom: floor, top: head, columns: 6, rows: 4 });
  for (const side of [-1, 1]) {
    addBox(kit, frame, CONCRETE, { x: middle + side * (half + 0.4), bottom: FOOT, top: head + 0.8, width: 0.8, back: 0, front: 0.55 });
    addGlassDoors(kit, frame, { x: middle + side * 1.4, floor });
  }
  addBox(kit, frame, CONCRETE, { x: middle, bottom: head, top: head + 0.8, width: 2 * half, back: 0, front: 0.55 });
  addBox(kit, frame, CONCRETE, { x: middle, bottom: floor + 2.6, top: floor + 2.85, width: 2 * half, back: 0, front: 1.8 });
}
