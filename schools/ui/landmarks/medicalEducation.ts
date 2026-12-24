import type { BufferGeometry } from "three";
import { addPlane, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { evenly } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import { offsetPath, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addRibbonTower } from "../../../src/architecture/ribbonTower";
import { addShadedWindows } from "../../../src/architecture/shadedWindows";
import type { Ring } from "../../../src/world/rings";
import { addGlassHall } from "./medicalEducationHall";
import { CARVER_LINK, COPPER, EAST_BASE, FOOT, GARDEN_BAY, LINK_TOP, LOBBY, NORTH_BASE, PENTHOUSE, PENTHOUSE_TOP, PROW, STONE_TOP, STONE_WING, WEDGES, WEST_TOWER } from "./medicalEducationPlan";

export const MEDICAL_EDUCATION_ID = 97402194;
const STONE = "limestonePanel";
const PATINA = "patinaPanel";
const FRAME = "taupePanel";
const ringThrough = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const medicalEducationWalls: readonly Ring[] = [
  ...[STONE_WING, NORTH_BASE, EAST_BASE, CARVER_LINK, WEST_TOWER, LOBBY].map(ringOf),
  ...[PROW, GARDEN_BAY, ...WEDGES.map(({ outline }) => offsetPath(outline, true, -1.1))].map(ringThrough),
];

export function buildMedicalEducation(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set([PATINA, STONE]));
  addStoneWing(kit);
  addBases(kit);
  addRibbonTower(kit, { plot: CARVER_LINK, sides: ["north", "south"], ribbons: [3.6, 7.9, 12.2, 16.5, 20.8].map((sill) => [sill, sill + 2.7] as const), bottom: FOOT, top: LINK_TOP, wall: PATINA, frameMaterial: FRAME, pane: 1.6 });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: STONE_TOP - 1, top: PENTHOUSE_TOP, drop: 0.2, wall: PATINA, coping: PATINA });
  addRoundColumns(kit, { spots: [-187, -168, -148].flatMap((z) => [-758, -755.6, -753.2].map((x) => ({ x, z }))), radius: 0.55, bottom: PENTHOUSE_TOP - 0.3, top: 31.4, material: "lightMetal" });
  addGlassHall(kit);
  return kit.build();
}

const WINDOW = { width: 2.3, height: 2.85, shade: 0.55 } as const;
const PITCH = 3.6;
const LOOK = { ...WINDOW, foot: COPPER.to, top: STONE_TOP, wall: STONE, frameMaterial: "metalPanel", sills: [16.5, 20.85] } as const;
const GLASS = { from: 7.5, columns: 1.7, out: 0.06 } as const;

function addStoneWing(kit: Kit): void {
  addParapetBlock(kit, { plot: STONE_WING, foot: COPPER.to, top: STONE_TOP, drop: 0.8, wall: STONE, coping: STONE, ownWalls: ["west", "east", "north"] });
  addShadedWindows(kit, frameOf(STONE_WING, "west"), { ...LOOK, columns: evenly({ count: 18, start: 3.1, pitch: PITCH }) });
  const isBesideLink = (x: number): boolean => x > 51 && x < 68;
  addShadedWindows(kit, frameOf(STONE_WING, "east"), { ...LOOK, columns: evenly({ count: 19, start: 3.1, pitch: PITCH }).filter((x) => !isBesideLink(x)) });
  addShadedWindows(kit, frameOf(STONE_WING, "north"), { ...LOOK, columns: evenly({ count: 8, start: 3.2, pitch: PITCH }) });
  addLowerFloors(kit, frameOf(STONE_WING, "west"));
  for (const side of ["north", "east"] as const) addPlainWall(kit, frameOf(STONE_WING, side), { bottom: FOOT, top: COPPER.to, material: "graniteSlab" });
}

function addLowerFloors(kit: Kit, frame: FacadeFrame): void {
  addPlainWall(kit, frame, { bottom: FOOT, top: GLASS.from, material: "graniteSlab" });
  addCurtain(kit, { width: frame.width, matrix: placedIn(frame, 0, 0, -0.2) }, { left: 0, right: frame.width, bottom: GLASS.from, top: COPPER.from, columns: Math.round(frame.width / GLASS.columns), rows: 2, frameMaterial: FRAME });
  addPlainWall(kit, frame, { bottom: COPPER.from, top: COPPER.to, material: PATINA });
  addBox(kit, frame, PATINA, { x: frame.width / 2, bottom: COPPER.from - 0.02, top: COPPER.from + 0.1, width: frame.width, back: -0.4, front: GLASS.out });
  for (const x of evenly({ count: 8, start: 6.7, pitch: 2 * PITCH })) {
    addBox(kit, frame, "metalPanel", { x, bottom: 12.1, top: 14.5, width: 1.7, back: -0.1, front: 0.08 });
    addBox(kit, frame, "curtainGlass", { x, bottom: 12.2, top: 14.4, width: 1.5, back: 0, front: 0.11 });
  }
}

function addBases(kit: Kit): void {
  const bases = [{ plot: NORTH_BASE, sides: ["north", "west", "south", "east"], glass: [3.6, 9.4] }, { plot: EAST_BASE, sides: ["east", "south", "north"], glass: [7.7, 10.4] }] as const satisfies readonly Readonly<{ plot: Plot; sides: readonly Side[]; glass: readonly number[] }>[];
  for (const { plot, sides, glass: [sill, head] } of bases) {
    addRibbonTower(kit, { plot, sides, ribbons: [[sill, head]], bottom: sill, top: 14.8, wall: PATINA, frameMaterial: FRAME, pane: 1.7 });
    for (const side of sides) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: sill, material: "graniteSlab" });
    addPlane(kit, { outline: ringOf(plot).map(([x, z]) => ({ x, z })), height: 14.83, material: "roof", facing: "up" });
  }
}
