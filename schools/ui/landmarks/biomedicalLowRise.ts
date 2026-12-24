import { addGlassRibbon, addPlane, addRoundColumns, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addGlazedWall } from "../../../src/architecture/glazedWall";
import type { Sign } from "../../../src/architecture/lettering";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import { addRibbonTower } from "../../../src/architecture/ribbonTower";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import { DRUM_OUTLINE, FOOT, LOW_ROOF, NORTH_CORNER, NORTH_CURVE, NORTH_TOWER, PAVILION, PAVILION_GROUND, PAVILION_HEIGHTS, SITE, SOUTH_BODY, SOUTH_TOWER, TOWER } from "./biomedicalPlan";

const TEAL = "tealPanel";
const GRANITE = "graniteSlab";
const FRAME = "door";
const PANE = 1.6;
const UNDER_TOWER = 1.2;

export function addTealBuildings(kit: Kit): void {
  addTowers(kit);
  addRibbonTower(kit, { plot: SOUTH_BODY, sides: ["south", "west"], ribbons: [[6.2, 9.2]], bottom: 6, top: LOW_ROOF, wall: TEAL, frameMaterial: FRAME, pane: PANE });
  addPlainWall(kit, frameOf(SOUTH_BODY, "south"), { bottom: FOOT, top: 6.2, material: GRANITE });
  addDrum(kit);
  addNorthCurve(kit);
  addPavilion(kit);
}

function addTowers(kit: Kit): void {
  const look = { ...TOWER, wall: TEAL, frameMaterial: FRAME, pane: PANE, shade: 0.8 } as const satisfies Partial<Parameters<typeof addRibbonTower>[1]> & Readonly<{ wall: FacadeMaterial }>;
  addRibbonTower(kit, { plot: SOUTH_TOWER, sides: ["west", "south", "east"], ...look });
  addRibbonTower(kit, { plot: NORTH_TOWER, sides: ["west", "north", "east"], ...look });
  for (const plot of [SOUTH_TOWER, NORTH_TOWER]) addPlane(kit, { outline: cornersOf(plot), height: TOWER.top + 0.02, material: "roof", facing: "up" });
  const { x: [west, east], z: [north, south] } = SOUTH_TOWER;
  const recess: Plot = { x: [west + UNDER_TOWER, east - UNDER_TOWER], z: [north, south - UNDER_TOWER] };
  for (const side of ["west", "south", "east"] as const) {
    const frame = frameOf(recess, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LOW_ROOF, top: TOWER.bottom, columns: Math.round(frame.width / PANE), rows: 1, frameMaterial: FRAME });
  }
  addRoundColumns(kit, { spots: [west + 0.7, (west + east) / 2, east - 0.7].map((x) => ({ x, z: south - 0.6 })), radius: 0.28, bottom: LOW_ROOF, top: TOWER.bottom, material: "lightMetal" });
  for (const side of ["west", "north", "east"] as const) {
    const frame = frameOf(NORTH_TOWER, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: 6, top: TOWER.bottom, columns: Math.round(frame.width / PANE), rows: 3, frameMaterial: FRAME });
    addPlainWall(kit, frame, { bottom: FOOT, top: 6.9, material: GRANITE });
  }
}

const DRUM_TEAL_FROM = 6.7;
const DRUM_TOP = 12.2;
const DRUM_WINDOWS = [[7, 9], [13, 15]] as const;

function addDrum(kit: Kit): void {
  addWall(kit, { path: DRUM_OUTLINE, closed: true, bottom: FOOT, top: DRUM_TEAL_FROM, material: GRANITE });
  addWall(kit, { path: DRUM_OUTLINE, closed: true, bottom: DRUM_TEAL_FROM, top: DRUM_TOP, material: TEAL });
  addFlatTop(kit, { outline: DRUM_OUTLINE, top: DRUM_TOP, drop: 0.5, wall: TEAL, trim: TEAL });
  for (const [first, last] of DRUM_WINDOWS) {
    const [from, to] = [DRUM_OUTLINE[first], DRUM_OUTLINE[last]];
    if (from === undefined || to === undefined) continue;
    const frame = facadeFrame(from, to);
    addBox(kit, frame, FRAME, { x: frame.width / 2, bottom: 6.9, top: 10.2, width: 1.5, back: 0, front: 0.2 });
    addCurtain(kit, { width: frame.width, matrix: placedIn(frame, 0, 0, 0.21) }, { left: frame.width / 2 - 0.7, right: frame.width / 2 + 0.7, bottom: 7, top: 10.1, columns: 1, rows: 2, frameMaterial: FRAME });
  }
}

function addNorthCurve(kit: Kit): void {
  const path = smoothOutline(NORTH_CURVE, { closed: false });
  addWall(kit, { path, closed: false, bottom: FOOT, top: 4.6, material: GRANITE });
  addGlassRibbon(kit, { path, bottom: 4.6, top: 8, bay: 2 });
  addWall(kit, { path, closed: false, bottom: 8, top: LOW_ROOF, material: TEAL });
  addPlane(kit, { outline: [...path, NORTH_CORNER], height: LOW_ROOF - 0.3, material: "roof", facing: "up" });
  const south = facadeFrame(NORTH_CURVE.at(-1) ?? NORTH_CORNER, NORTH_CORNER);
  addPlainWall(kit, south, { bottom: 7, top: LOW_ROOF, material: TEAL });
}

function addPavilion(kit: Kit): void {
  const { floor, underside, sill, head, top } = PAVILION_HEIGHTS;
  addRibbonTower(kit, { plot: PAVILION, sides: ["east", "north"], ribbons: [[sill, head]], bottom: underside, top, wall: TEAL, frameMaterial: FRAME, pane: 1.4 });
  addPlane(kit, { outline: cornersOf(PAVILION), height: top + 0.02, material: "roof", facing: "up" });
  const cornerWindow = 2.6;
  const south = frameOf(PAVILION, "south");
  addGlazedWall(kit, south, { foot: underside, top, wall: TEAL, frameMaterial: FRAME, depth: 0.3, glazing: [{ opening: { x: south.width - cornerWindow / 2 - 0.02, bottom: sill, width: cornerWindow, height: head - sill }, columns: 2, rows: 2 }] });
  addPlainWall(kit, frameOf(PAVILION, "west"), { bottom: LOW_ROOF - 1, top, material: TEAL });
  const east = frameOf(PAVILION_GROUND, "east");
  addGlazedWall(kit, east, { foot: FOOT, top: underside, wall: GRANITE, frameMaterial: FRAME, depth: 0.3, glazing: [
    { opening: { x: 3.6, bottom: floor + 0.7, width: 5.4, height: 2.6 }, columns: 5, rows: 2 },
    { opening: { x: 8.6, bottom: floor, width: 3.2, height: 3.3 }, columns: 4, rows: 1 },
  ] });
  addGlassDoors(kit, { width: east.width, matrix: placedIn(east, 0, 0, -0.35) }, { x: 8.6, floor, frameMaterial: "lightMetal" });
  addGlazedWall(kit, frameOf(PAVILION_GROUND, "south"), { foot: FOOT, top: underside, wall: GRANITE, frameMaterial: FRAME, depth: 0.3, glazing: [{ opening: { x: 5, bottom: floor + 0.7, width: 3.2, height: 2.6 }, columns: 2, rows: 2 }] });
}

const lettersOn = (text: string, height: number): Sign => ({
  width: 6.6, height: 0.5, color: "#f1f3f0",
  lines: [{ text, font: "600 56px Georgia, 'Times New Roman', serif", baseline: 58 }],
  matrix: SITE.matrix.clone().multiply(placedIn(frameOf(PAVILION, "east"), 7.4, height, 0.04)),
});
export const BIOMEDICAL_LETTERS: readonly Sign[] = [lettersOn("PAPPAJOHN BIOMEDICAL INSTITUTE", 11.3), lettersOn("IOWA NEUROSCIENCE INSTITUTE", 6.9)];
