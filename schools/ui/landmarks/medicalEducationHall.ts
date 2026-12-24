import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addLeaningBand, leaningFrame } from "../../../src/architecture/leaningWall";
import type { LeaningWall } from "../../../src/architecture/leaningWall";
import type { Sign } from "../../../src/architecture/lettering";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, offsetPath, placedIn } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addRibbonTower, addRibbonWalls } from "../../../src/architecture/ribbonTower";
import { addGlassUnderRoof, addTiltedSlab } from "../../../src/architecture/tiltedRoof";
import { requirePresent } from "../../../src/invariant";
import { BULGE, COPPER, COURT, FOOT, GARDEN_BAY, GARDEN_BAY_TOP, LOBBY, LOBBY_ROOF, PROW, PROW_EAVE, PROW_EAVE_TOP, PROW_ROOF, PROW_WALL_TOP, WEDGES, WEST_TOWER, WEST_TOWER_TOP, prowRoofAt } from "./medicalEducationPlan";
import type { Wedge } from "./medicalEducationPlan";

const PATINA: FacadeMaterial = "patinaPanel";
const FRAME: FacadeMaterial = "taupePanel";
const GRANITE: FacadeMaterial = "graniteSlab";
const PANE = 1.55;
const PLINTH = 7.3;
const EAVE = { out: 0.75, high: 0.45 } as const;

export function addGlassHall(kit: Kit): void {
  addWestTower(kit);
  addBulge(kit);
  addLobby(kit);
  addProw(kit);
  for (const wedge of WEDGES) addWedge(kit, wedge);
  addGardenBay(kit);
}

function addWestTower(kit: Kit): void {
  const sides = ["west", "south", "north"] as const;
  addRibbonTower(kit, { plot: WEST_TOWER, sides, ribbons: [[PLINTH, 10.2], [15.4, 18.8], [19.8, 23.3]], bottom: PLINTH, top: WEST_TOWER_TOP, wall: PATINA, frameMaterial: FRAME, pane: PANE, shade: 0.5 });
  addPlane(kit, { outline: cornersOf(WEST_TOWER), height: WEST_TOWER_TOP + 0.03, material: "roof", facing: "up" });
  for (const side of sides) {
    const frame = frameOf(WEST_TOWER, side);
    addPlainWall(kit, frame, { bottom: FOOT, top: PLINTH, material: GRANITE });
    addBox(kit, frame, PATINA, { x: frame.width / 2, bottom: WEST_TOWER_TOP - EAVE.high, top: WEST_TOWER_TOP + 0.02, width: frame.width + 2 * EAVE.out, back: -0.2, front: EAVE.out });
  }
}

function addBulge(kit: Kit): void {
  const wall: LeaningWall = { foot: offsetPath(BULGE, false, -0.7), head: BULGE, bottom: COPPER.from - 0.5, top: COPPER.to };
  addLeaningBand(kit, wall, { from: wall.bottom, to: wall.top, material: PATINA });
  addPlane(kit, { outline: wall.foot, height: wall.bottom, material: "metalPanel", facing: "down" });
  addPlane(kit, { outline: wall.head, height: wall.top, material: PATINA, facing: "up" });
}

const DOORS = { count: 2, pitch: 2, x: 4.2 } as const;

function addLobby(kit: Kit): void {
  const { x: [west, east], z: [north, south] } = LOBBY_ROOF;
  for (const side of ["west", "south"] as const) {
    const frame = frameOf(LOBBY, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: COURT - 0.4, top: 11.3, columns: Math.round(frame.width / 1.3), rows: 3, frameMaterial: FRAME });
  }
  const entry = frameOf(LOBBY, "west");
  for (let leaf = 0; leaf < DOORS.count; leaf++) addGlassDoors(kit, entry, { x: DOORS.x + (leaf - 0.5) * DOORS.pitch, floor: COURT, frameMaterial: "lightMetal" });
  addBox(kit, entry, "lightMetal", { x: DOORS.x, bottom: 9.75, top: 9.95, width: 6, back: 0, front: 2.4 });
  const roof = { x: [west, east], z: [north, south] } as const;
  for (const side of ["west", "south", "north"] as const) addPlainWall(kit, frameOf(roof, side), { bottom: 11.2, top: 12, material: PATINA });
  addPlane(kit, { outline: cornersOf(roof), height: 12, material: PATINA, facing: "up" });
  addPlane(kit, { outline: cornersOf(roof), height: 11.2, material: PATINA, facing: "down" });
}

function addProw(kit: Kit): void {
  const ribbons = [[PLINTH, 10], [11.4, 14.1], [15.4, 18.7], [19.8, 23.2], [25.1, 27.2]] as const;
  addRibbonWalls(kit, { outline: PROW, edges: [0, 1, 2, 3, 4], ribbons, bottom: PLINTH, top: PROW_WALL_TOP, wall: PATINA, frameMaterial: FRAME, pane: PANE, shade: 0.55 });
  addWall(kit, { path: PROW, closed: true, bottom: FOOT, top: PLINTH, material: GRANITE });
  addWall(kit, { path: PROW, closed: true, bottom: PROW_WALL_TOP, top: (spot) => prowRoofAt(spot) - 0.4, material: PATINA });
  addTiltedSlab(kit, { outline: PROW_ROOF, heightAt: prowRoofAt, thick: EAVE.high, material: PATINA });
  addTiltedSlab(kit, { outline: PROW_EAVE, heightAt: () => PROW_EAVE_TOP, thick: EAVE.high, material: PATINA });
}

const WEDGE = { inset: 1.1, belt: [9.5, 11.4], eave: 0.75 } as const;

function addWedge(kit: Kit, { outline, heightAt }: Wedge): void {
  addTiltedSlab(kit, { outline, heightAt, thick: WEDGE.eave, material: PATINA });
  const ring = offsetPath(outline, true, -WEDGE.inset);
  const path = [...ring, ...ring.slice(0, 1)];
  const [beltFoot, beltHead] = WEDGE.belt;
  addWall(kit, { path, closed: false, bottom: FOOT, top: PLINTH, material: GRANITE });
  addGlassUnderRoof(kit, { path, bottom: PLINTH, topAt: () => beltFoot, pane: PANE, frameMaterial: FRAME });
  addWall(kit, { path: offsetPath(path, false, 0.15), closed: false, bottom: beltFoot, top: beltHead, material: PATINA });
  addGlassUnderRoof(kit, { path, bottom: beltHead, topAt: (spot) => heightAt(spot) - WEDGE.eave, pane: 1.9, frameMaterial: FRAME });
}

function addGardenBay(kit: Kit): void {
  const ring = offsetPath(GARDEN_BAY, true, -0.6);
  const path = [...ring, ...ring.slice(0, 1)];
  addWall(kit, { path, closed: false, bottom: FOOT, top: PLINTH, material: GRANITE });
  addGlassUnderRoof(kit, { path, bottom: PLINTH, topAt: () => GARDEN_BAY_TOP - 0.6, pane: PANE, frameMaterial: FRAME });
  addTiltedSlab(kit, { outline: GARDEN_BAY, heightAt: () => GARDEN_BAY_TOP, thick: 0.6, material: PATINA });
}

const NAMES = ["INSTITUTE FOR VISION RESEARCH", "CARVER FAMILY CENTER FOR MACULAR DEGENERATION", "SAHAI MEDICAL EDUCATION CENTER", "ROY J. CARVER MOLECULAR SCIENCE RESEARCH CENTER"] as const;
const LETTERS = { from: 1, to: 3, width: 6, height: 2.5, above: 1.6, out: 0.55 } as const;

function namePanel(): Sign {
  const corner = (index: number): PlanPoint => requirePresent(BULGE[index], "corner of the curved front");
  const head = [corner(LETTERS.from), corner(LETTERS.to)];
  const wall: LeaningWall = { foot: offsetPath(head, false, -0.7), head, bottom: COPPER.from - 0.5, top: COPPER.to };
  const frame = leaningFrame(wall, { edge: 0, level: wall.bottom });
  return {
    width: LETTERS.width, height: LETTERS.height, color: "#e4e9e4",
    lines: NAMES.map((text, index) => ({ text, font: "600 30px Georgia, 'Times New Roman', serif", baseline: 60 + index * 104 })),
    matrix: placedIn(frame, facadeFrame(head[0] ?? corner(0), head[1] ?? corner(0)).width / 2 - 0.1, LETTERS.above, LETTERS.out),
  };
}
export const MEDICAL_EDUCATION_LETTERS: readonly Sign[] = [namePanel()];
