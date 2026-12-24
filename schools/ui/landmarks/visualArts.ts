import type { BufferGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, DEEP } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addShiftedLevels, levelRing, straightWalls } from "../../../src/architecture/shiftedLevels";
import type { WallSpan } from "../../../src/architecture/shiftedLevels";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { COURT, ENTRY, HEIGHTS, LEVELS, SCREEN, WINDOWS, ZINC } from "./visualArtsPlan";

export const VISUAL_ARTS_ID = 439822443;
export const visualArtsWalls: readonly Ring[] = [levelRing(LEVELS[0].runs)];
export const visualArtsEntries: readonly WallSpan[] = straightWalls(LEVELS[0].runs, COURT).filter(({ wall }) => wall === ENTRY);

export const DOOR_FLOORS = [-12.65, -11.25, -8.95] as const;
const DOOR_HEAD = 3;
const PLANT_ROOM = { outline: [{ x: -463, z: -562 }, { x: -450.73, z: -553.61 }, { x: -461, z: -544 }, { x: -464, z: -531 }, { x: -471, z: -526 }, { x: -484, z: -542 }], top: 12.4 } as const;
const LOWER_ROOM = { outline: [{ x: -450.73, z: -553.61 }, { x: -447, z: -548 }, { x: -447.5, z: -533.5 }, { x: -462.5, z: -528 }, { x: -461, z: -544 }], top: 10.4 } as const;
const SKYLIGHT: readonly PlanPoint[] = [{ x: -459.7, z: -554.3 }, { x: -452.1, z: -547.8 }, { x: -452.1, z: -541.4 }, { x: -459.7, z: -532.6 }, { x: -468.5, z: -530.8 }, { x: -463.3, z: -550.8 }];
const SKYLIGHT_TOP = 13;

export function buildVisualArts(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set([SCREEN, ZINC, COURT]));
  const [first, ...upper] = LEVELS;
  const withoutEntries = { ...first, runs: first.runs.map((run) => (run.wall === ENTRY ? { ...run, wall: "steel" as const } : run)) };
  addShiftedLevels(kit, { levels: [withoutEntries, ...upper], windows: WINDOWS, court: COURT, veil: "veiledWindow", soffit: "paleMetal", parapet: 0.6 });
  visualArtsEntries.forEach((entry, index) => addEntry(kit, entry, DOOR_FLOORS[index] ?? DOOR_FLOORS[0]));
  for (const { outline, top } of [LOWER_ROOM, PLANT_ROOM]) {
    addWall(kit, { path: outline, closed: true, bottom: HEIGHTS.roof - 1, top, material: ZINC });
    addFlatTop(kit, { outline, top, drop: 0.2, wall: ZINC, trim: "steel" });
  }
  addWall(kit, { path: SKYLIGHT, closed: true, bottom: HEIGHTS.roof - 1, top: SKYLIGHT_TOP, material: COURT });
  addPlane(kit, { outline: SKYLIGHT, height: SKYLIGHT_TOP, material: "frostedGlass", facing: "up" });
  return kit.build();
}

function addEntry(kit: Kit, { frame }: WallSpan, floor: number): void {
  const { width } = frame;
  addBox(kit, frame, "concrete", { x: width / 2, bottom: DEEP, top: floor, width, back: 0, front: 0.2 });
  addCurtain(kit, frame, { left: 0, right: width, bottom: floor, top: floor + DOOR_HEAD, columns: Math.round(width / 1.5), rows: 1 });
  addCurtain(kit, frame, { left: 0, right: width, bottom: floor + DOOR_HEAD, top: HEIGHTS.ground, columns: Math.round(width / 0.7), rows: 1, glass: COURT });
  addGlassDoors(kit, frame, { x: width / 2, floor });
}
