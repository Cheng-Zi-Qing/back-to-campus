import type { BufferGeometry } from "three";
import { addPlane, addRoundColumns, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { evenly } from "../../../src/architecture/glazedWall";
import { addLeaningBand, addLeaningGlass, leaningFrame } from "../../../src/architecture/leaningWall";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addRibbonWalls } from "../../../src/architecture/ribbonTower";
import { addShadedWindows } from "../../../src/architecture/shadedWindows";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";
import { FLOORS, FOOT, PENTHOUSES, SITE, SKIRT, SKIRT_COPPER_FROM, SKIRT_INNER, SKIRT_TOP, STACKS, STONE_OUTLINE, STONE_TOP, STREET, TOWER_OUTLINE, TOWER_TOP } from "./carverResearchPlan";

export const CARVER_RESEARCH_ID = 439821883;
const STONE = "limestonePanel";
const PATINA = "patinaPanel";
const FRAME = "taupePanel";
const PANE = 1.55;

const ringThrough = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const carverResearchWalls: readonly Ring[] = [STONE_OUTLINE, TOWER_OUTLINE, [...SKIRT.foot, { x: 41.5, z: -10 }, { x: -14, z: -10 }]].map((outline) => SITE.ringAt(ringThrough(outline)));

export function buildCarverResearch(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addStoneWings(kit);
  addTower(kit);
  addSkirt(kit);
  for (const { plot, top } of PENTHOUSES) addParapetBlock(kit, { plot, foot: STONE_TOP - 1, top, drop: 0.2, wall: "zincPanel", coping: "zincPanel" });
  addRoundColumns(kit, { ...STACKS, material: "lightMetal" });
  return SITE.place(kit.build());
}

const WINDOW = { width: 1.95, height: 2.25, shade: 0.75 } as const;
const UPPER = FLOORS.map((floor) => floor + 0.95);
const COLUMN_PITCH = 3.45;
type Bays = Readonly<{ edge: number; columns: readonly number[]; sills: readonly number[] }>;
const BAYS: readonly Bays[] = [
  { edge: 0, columns: evenly({ count: 6, start: 7.4, pitch: COLUMN_PITCH }), sills: [4.4, 8.5, ...UPPER] },
  { edge: 2, columns: evenly({ count: 13, start: 3.5, pitch: COLUMN_PITCH }), sills: UPPER },
  { edge: 5, columns: evenly({ count: 11, start: 2.6, pitch: COLUMN_PITCH }), sills: [8.5, ...UPPER] },
  { edge: 7, columns: evenly({ count: 7, start: 2.2, pitch: COLUMN_PITCH }), sills: [8.5, ...UPPER] },
  { edge: 9, columns: [3, 6.4, 22.4], sills: UPPER },
];

function edgeFrame(outline: readonly PlanPoint[], edge: number): FacadeFrame {
  return facadeFrame(requirePresent(outline[edge], "corner"), requirePresent(outline[(edge + 1) % outline.length], "next corner"));
}

function addStoneWings(kit: Kit): void {
  STONE_OUTLINE.forEach((_, edge) => {
    const frame = edgeFrame(STONE_OUTLINE, edge);
    const bays = BAYS.find((candidate) => candidate.edge === edge);
    if (bays === undefined) return addPlainWall(kit, frame, { bottom: FOOT, top: STONE_TOP, material: STONE });
    addShadedWindows(kit, frame, { ...WINDOW, foot: FOOT, top: STONE_TOP, wall: STONE, frameMaterial: "metalPanel", columns: bays.columns, sills: bays.sills });
  });
  addFlatTop(kit, { outline: STONE_OUTLINE, top: STONE_TOP, drop: 0.7, wall: STONE, trim: STONE });
}

const EAVE = { out: 0.75, high: 0.38 } as const;
const OPEN_CORNER = 3.4;

function addTower(kit: Kit): void {
  addRibbonWalls(kit, { outline: TOWER_OUTLINE, edges: [0, 1, 2], ribbons: FLOORS.map((floor) => [floor + 0.15, floor + 2.8] as const), bottom: SKIRT_TOP - 0.1, top: TOWER_TOP, wall: PATINA, frameMaterial: FRAME, pane: PANE, shade: 0.6 });
  addPlane(kit, { outline: TOWER_OUTLINE, height: TOWER_TOP + 0.03, material: "roof", facing: "up" });
  for (const edge of [0, 1]) {
    const frame = edgeFrame(TOWER_OUTLINE, edge);
    addBox(kit, frame, PATINA, { x: frame.width / 2, bottom: TOWER_TOP - EAVE.high, top: TOWER_TOP + 0.02, width: frame.width + 2 * EAVE.out, back: -0.2, front: EAVE.out });
  }
  addCurtain(kit, edgeFrame(TOWER_OUTLINE, 1), { left: 0, right: OPEN_CORNER, bottom: FOOT, top: SKIRT_TOP, columns: 2, rows: 4, frameMaterial: FRAME });
}

const SKIRT_EDGE = { street: 0, east: 1 } as const;
const SLITS = { xs: [2.3, 4.3, 6.3], width: 0.75, bottom: 1.6, height: 2.5 } as const;
const DOORS = [{ edge: SKIRT_EDGE.street, x: 4.6 }, { edge: SKIRT_EDGE.east, x: 10 }] as const;

function addSkirt(kit: Kit): void {
  addWall(kit, { path: SKIRT.foot, closed: false, bottom: FOOT, top: SKIRT.bottom + 0.1, material: "graniteSlab" });
  addLeaningGlass(kit, SKIRT, { from: SKIRT.bottom, to: SKIRT_COPPER_FROM, pane: 1.7, frameMaterial: FRAME });
  addLeaningBand(kit, SKIRT, { from: SKIRT_COPPER_FROM, to: SKIRT_TOP, material: PATINA });
  addPlane(kit, { outline: [...SKIRT.head, ...SKIRT_INNER], height: SKIRT_TOP, material: PATINA, facing: "up" });
  const east = leaningFrame(SKIRT, { edge: SKIRT_EDGE.east, level: SKIRT_COPPER_FROM });
  for (const x of SLITS.xs) {
    addBox(kit, east, FRAME, { x, bottom: SLITS.bottom - 0.08, top: SLITS.bottom + SLITS.height + 0.08, width: SLITS.width + 0.16, back: 0, front: 0.05 });
    addBox(kit, east, "groundFacingGlass", { x, bottom: SLITS.bottom, top: SLITS.bottom + SLITS.height, width: SLITS.width, back: 0, front: 0.07 });
  }
  for (const { edge, x } of DOORS) addEntrance(kit, edgeFrame(SKIRT.foot, edge), x);
}

function addEntrance(kit: Kit, frame: FacadeFrame, x: number): void {
  addBox(kit, frame, FRAME, { x, bottom: STREET - 0.4, top: STREET + 2.7, width: 2.3, back: -0.2, front: 0.4 });
  addGlassDoors(kit, { width: frame.width, matrix: placedIn(frame, 0, 0, 0.25) }, { x, floor: STREET });
}

const lettersOn = (edge: number): Sign => {
  const frame = leaningFrame(SKIRT, { edge, level: SKIRT_COPPER_FROM });
  const x = edge === SKIRT_EDGE.east ? frame.width - 7.6 : 7.6;
  return {
    width: 13.4, height: 0.5, color: "#39433f",
    lines: [{ text: "ROY J. AND LUCILLE A. CARVER BIOMEDICAL RESEARCH BUILDING", font: "600 28px Georgia, 'Times New Roman', serif", baseline: 28 }],
    matrix: SITE.matrix.clone().multiply(placedIn(frame, x, 0.5, 0.04)),
  };
};
export const CARVER_RESEARCH_LETTERS: readonly Sign[] = [SKIRT_EDGE.east, SKIRT_EDGE.street].map(lettersOn);
