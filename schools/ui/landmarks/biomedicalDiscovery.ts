import type { BufferGeometry } from "three";
import { addPlane, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addGlazedWall, evenly } from "../../../src/architecture/glazedWall";
import type { GlazedOpening } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addShadedWindows } from "../../../src/architecture/shadedWindows";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addTealBuildings } from "./biomedicalLowRise";
import { BAYS, DRUM_OUTLINE, FLOORS, FOOT, MAIN_OUTLINE, NORTH_CORNER, NORTH_CURVE, NORTH_TOWER, PAVILION_GROUND, PENTHOUSES, PODIUM, PODIUM_TOP, RECESS, ROOF, SILL, SITE, SOUTH_BODY, WEST_LOW, WEST_LOW_TOP } from "./biomedicalPlan";

export const BIOMEDICAL_ID = 439821288;
const STONE = "limestonePanel";
const GRANITE = "graniteSlab";
const TAUPE = "taupePanel";
const FRAME = "door";

const ringThrough = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const biomedicalWalls: readonly Ring[] = [
  ringThrough(MAIN_OUTLINE), ringThrough(DRUM_OUTLINE), ringThrough([...NORTH_CURVE, NORTH_CORNER]),
  ...[WEST_LOW, PODIUM, NORTH_TOWER, SOUTH_BODY, PAVILION_GROUND].map(ringOf),
].map(SITE.ringAt);

export function buildBiomedicalDiscovery(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addStoneBlock(kit);
  addStreetFront(kit);
  addWestFront(kit);
  addPodium(kit);
  addTealBuildings(kit);
  for (const plot of PENTHOUSES) addParapetBlock(kit, { plot, foot: ROOF - 1, top: 43, drop: 0.4, wall: "lightMetal", coping: "lightMetal" });
  return SITE.place(kit.build());
}

const EDGE = { northEast: 0, street: 1, westStrips: [3, 7] as readonly number[], topFloor: 5 } as const;

function addStoneBlock(kit: Kit): void {
  MAIN_OUTLINE.forEach((from, index) => {
    if (index === EDGE.street) return;
    const to = MAIN_OUTLINE[(index + 1) % MAIN_OUTLINE.length] ?? from;
    if (index === EDGE.northEast) return addPlainWall(kit, facadeFrame(from, { x: RECESS.wall, z: to.z }), { bottom: FOOT, top: ROOF, material: STONE });
    const frame = facadeFrame(from, to);
    if (EDGE.westStrips.includes(index)) return addStripWall(kit, frame, frame.width - 1.4);
    addPlainWall(kit, frame, { bottom: index === EDGE.topFloor ? WEST_LOW_TOP - 1 : FOOT, top: ROOF, material: STONE });
  });
  addFlatTop(kit, { outline: MAIN_OUTLINE, top: ROOF, drop: 0.8, wall: STONE, trim: STONE });
}

function addStripWall(kit: Kit, frame: FacadeFrame, x: number): void {
  addGlazedWall(kit, frame, { foot: FOOT, top: ROOF, wall: STONE, frameMaterial: FRAME, depth: 0.3, glazing: [{ opening: { x, bottom: PODIUM_TOP, width: 0.95, height: 25 }, columns: 1, rows: 14 }] });
}

function addStreetFront(kit: Kit): void {
  const { wall, soffit, south } = RECESS;
  const [north, east, end] = [-31.5, 8.2, 27];
  addStripWall(kit, frameOf({ x: [wall, east], z: [south, end] }, "east"), 1.6);
  addPlainWall(kit, frameOf({ x: [wall, east], z: [south, end] }, "north"), { bottom: FOOT, top: ROOF, material: STONE });
  const cornice: Plot = { x: [wall, east], z: [north, south] };
  for (const side of ["north", "east"] as const) addPlainWall(kit, frameOf(cornice, side), { bottom: soffit, top: ROOF, material: STONE });
  addPlane(kit, { outline: cornersOf(cornice), height: soffit, material: STONE, facing: "down" });
  const back = frameOf(cornice, "east");
  const recessed: FacadeFrame = frameOf({ x: [0, wall], z: cornice.z }, "east");
  const glazing = BAYS.centers.flatMap((center): GlazedOpening[] => {
    const x = south - center;
    return [
      { opening: { x, bottom: PODIUM_TOP - 0.2, width: 3, height: 1.6 }, columns: 3, rows: 1 },
      ...FLOORS.flatMap((floor) => [-2.15, 2.15].map((beside): GlazedOpening => ({ opening: { x: x + beside, bottom: SILL + floor - 0.2, width: 0.75, height: 3.2 }, columns: 1, rows: 2 }))),
    ];
  });
  addGlazedWall(kit, recessed, { foot: PODIUM_TOP - 1, top: soffit, wall: STONE, frameMaterial: FRAME, depth: 0.25, glazing });
  for (const center of BAYS.centers) addBay(kit, center);
  addRoundColumns(kit, { spots: BAYS.centers.map((z) => ({ x: (wall + east) / 2 + 0.1, z })), radius: 0.7, bottom: soffit - 0.75, top: soffit, material: "zincPanel" });
  addBox(kit, back, STONE, { x: back.width / 2, bottom: soffit - 0.02, top: soffit + 0.1, width: back.width, back: -0.1, front: 0.02 });
}

function addBay(kit: Kit, center: number): void {
  const plot: Plot = { x: [RECESS.wall, BAYS.front], z: [center - BAYS.half, center + BAYS.half] };
  addParapetBlock(kit, { plot, foot: BAYS.bottom, top: BAYS.top, drop: 0.05, wall: TAUPE, coping: TAUPE, ownWalls: ["east"] });
  addPlane(kit, { outline: cornersOf(plot), height: BAYS.bottom, material: TAUPE, facing: "down" });
  addGlazedWall(kit, frameOf(plot, "east"), { foot: BAYS.bottom, top: BAYS.top, wall: TAUPE, frameMaterial: FRAME, depth: 0.12, glazing: FLOORS.map((floor) => ({ opening: { x: BAYS.half, bottom: SILL + floor, width: 2.75, height: 2.8 }, columns: 3, rows: 2 })) });
}

const WEST_WINDOW = { width: 1.95, height: 2.15, shade: 0.75 } as const;

function addWestFront(kit: Kit): void {
  addParapetBlock(kit, { plot: WEST_LOW, foot: FOOT, top: WEST_LOW_TOP, drop: 0.7, wall: STONE, coping: STONE, ownWalls: ["west"] });
  const west = frameOf(WEST_LOW, "west");
  const sills = [SILL - 4.47, ...FLOORS.map((floor) => SILL + floor)].map((sill) => sill + 0.4);
  addShadedWindows(kit, west, { ...WEST_WINDOW, foot: FOOT, top: WEST_LOW_TOP, wall: STONE, frameMaterial: FRAME, columns: evenly({ count: 12, start: 2.8, pitch: 3 }), sills });
}

function addPodium(kit: Kit): void {
  addParapetBlock(kit, { plot: PODIUM, foot: FOOT, top: PODIUM_TOP, drop: 0.6, wall: GRANITE, coping: GRANITE, ownWalls: ["east"] });
  addGlazedWall(kit, frameOf(PODIUM, "east"), { foot: FOOT, top: PODIUM_TOP, wall: GRANITE, frameMaterial: FRAME, depth: 0.25, glazing: evenly({ count: 11, start: 3.2, pitch: 5.15 }).map((x) => ({ opening: { x, bottom: 3.9, width: 2.5, height: 2.6 }, columns: 2, rows: 2 })) });
}
