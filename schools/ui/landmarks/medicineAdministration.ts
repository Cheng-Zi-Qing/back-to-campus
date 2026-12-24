import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { setBack } from "../../../src/architecture/glazedWall";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addCover, addGlassPyramid, addPiers, cornerPiers } from "../../../src/architecture/pyramidPavilion";
import { addSteppedGate } from "../../../src/architecture/steppedGate";
import { addStripedRibbonWalls } from "../../../src/architecture/stripedRibbonWalls";
import type { Ring } from "../../../src/world/rings";
import { FOOT, GROUND, SITE } from "./ecksteinPlan";

export const MEDICINE_ADMINISTRATION_IDS = [968278399, 968278398] as const;
const BRICK = "brick";
const WHITE = "paleMetal";
const FRAME = "lightMetal";

const [PROW, PROW_EAST, SOUTH_WEST, NORTH_WEST]: readonly [PlanPoint, PlanPoint, PlanPoint, PlanPoint] = [{ x: -843.5, z: -32.5 }, { x: -837.8, z: -26.8 }, { x: -856.8, z: 13 }, { x: -856.9, z: -26.9 }];
const OUTLINE: readonly PlanPoint[] = [
  PROW, PROW_EAST, { x: -830.1, z: -26.8 }, { x: -823.9, z: -21.2 }, { x: -823.7, z: -13.7 }, { x: -840.8, z: -13.4 }, { x: -840.9, z: 3.5 }, { x: -824, z: 3.1 },
  { x: -823.9, z: 18.4 }, { x: -829.5, z: 18.4 }, { x: -829.6, z: 12.7 }, SOUTH_WEST, NORTH_WEST, { x: -848.8, z: -27 },
];
const WINDOWED_EDGES = [0, 1, 2, 3, 11, 12, 13];
const SILLS = [8, 12.4, 16.75] as const;
const TOP = 21.2;
const PLANT_ROOM: Plot = { x: [-841.2, -823.9], z: [-13.8, 3.7] };
const PLANT_ROOM_TOP = 24.3;
const GRID = { left: 32, right: 36.8, below: 1.5, above: 1.5 } as const;
const BRICK_END = { center: 38.4, width: 3 } as const;

const PAVILION: Plot = { x: [-45.4, -38.7], z: [-29, -22] };
const COVER = { top: 12.1, fascia: 1.9, pier: 1.5, peak: 14.4 } as const;
const SKYLIGHT: Plot = { x: [-45, -42.4], z: [-8.1, -5.5] };
const GATE = { west: { x: -38.6, z: -28.7 }, east: { x: -27.3, z: -28.7 }, depth: 1.3, pier: 1.6, openingTop: 12.3, peak: 17 } as const;
const GATE_WIDTH = GATE.east.x - GATE.west.x;

const gatePiers: readonly Plot[] = [GATE.west.x, GATE.east.x - GATE.pier].map((x) => ({ x: [x, x + GATE.pier], z: [GATE.west.z, GATE.west.z + GATE.depth] }));
const pavilionPiers = cornerPiers(PAVILION, COVER.pier);
export const medicineAdministrationWalls: readonly Ring[] = [OUTLINE.map(({ x, z }) => [x, z] as const), ...[...pavilionPiers, ...gatePiers].map(ringOf).map(SITE.ringAt)];

export function buildMedicineAdministration(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const building = createMeshKit<FacadeMaterial>();
  addBuilding(building);
  const court = createMeshKit<FacadeMaterial>();
  addCourt(court);
  return [building.build(), SITE.place(court.build())];
}

function addBuilding(kit: Kit): void {
  addStripedRibbonWalls(kit, { outline: OUTLINE, edges: WINDOWED_EDGES, sills: SILLS, windowHeight: 1.25, bottom: FOOT, top: TOP, wall: "scoredBlock", stripe: BRICK, trim: FRAME, hasCrown: true });
  addParapetBlock(kit, { plot: PLANT_ROOM, foot: TOP - 0.8, top: PLANT_ROOM_TOP, drop: 0.2, wall: "rosePanel", coping: FRAME });
  const west = facadeFrame(SOUTH_WEST, NORTH_WEST);
  addBox(kit, west, BRICK, { x: BRICK_END.center, bottom: FOOT, top: TOP - 0.2, width: BRICK_END.width, back: -0.35, front: 0.05 });
  for (const sill of SILLS.slice(1)) addCurtain(kit, setBack(west, -0.07), { left: GRID.left, right: GRID.right, bottom: sill - GRID.below, top: sill + GRID.above, columns: 5, rows: 4, frameMaterial: FRAME });
  const entrance = facadeFrame(PROW, PROW_EAST);
  addGlassDoors(kit, setBack(entrance, -0.1), { x: entrance.width / 2, floor: GROUND, frameMaterial: FRAME });
}

const gateFrame = facadeFrame(GATE.west, GATE.east);

function addCourt(kit: Kit): void {
  addPiers(kit, pavilionPiers, { bottom: FOOT, top: COVER.top - COVER.fascia + 0.1, material: BRICK });
  addCover(kit, { plot: PAVILION, top: COVER.top, fascia: COVER.fascia, wall: BRICK, trim: WHITE });
  const { x: [west, east], z: [north, south] } = PAVILION;
  addGlassPyramid(kit, { plot: { x: [west + 0.9, east - 0.9], z: [north + 0.9, south - 0.9] }, base: COVER.top, peak: COVER.peak, trim: WHITE, bars: 3 });
  addGlassPyramid(kit, { plot: SKYLIGHT, base: TOP, peak: TOP + 1.2, trim: WHITE, bars: 2 });
  const [low, high] = [14.2, 15.1];
  addSteppedGate(kit, gateFrame, {
    skyline: [[0, low], [1.2, low], [1.2, high], [2.6, high], [GATE_WIDTH / 2, GATE.peak], [GATE_WIDTH - 2.6, high], [GATE_WIDTH - 1.2, high], [GATE_WIDTH - 1.2, low], [GATE_WIDTH, low]],
    opening: { from: GATE.pier, to: GATE_WIDTH - GATE.pier, top: GATE.openingTop }, bottom: FOOT, depth: GATE.depth, wall: BRICK, coping: "limestonePanel",
  });
}

const FONT = "Georgia, 'Times New Roman', serif";
const LIGHT = "#f0ece2";
const pavilionFront = frameOf(PAVILION, "north");
const inCourt = (frame: typeof gateFrame, y: number) => SITE.matrix.clone().multiply(placedIn(frame, frame.width / 2, y, 0.03));
export const MEDICINE_ADMINISTRATION_LETTERS: readonly Sign[] = [
  { width: 5.4, height: 1.2, color: LIGHT, matrix: inCourt(pavilionFront, COVER.top - COVER.fascia / 2 - 0.05), lines: ["COLLEGE OF MEDICINE", "ADMINISTRATION BUILDING"].map((text, index) => ({ text, font: `700 70px ${FONT}`, baseline: 88 + index * 100 })) },
  { width: 6.6, height: 1.3, color: LIGHT, matrix: inCourt(gateFrame, 13.5), lines: ["ROY J. AND LUCILLE A. CARVER", "COLLEGE OF MEDICINE"].map((text, index) => ({ text, font: `700 58px ${FONT}`, baseline: 80 + index * 86 })) },
];
