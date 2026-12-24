import type { BufferGeometry } from "three";
import { addPier, addCrossGableRoof, addDiamondScreen, addGableWall, gableWallOf, hallCorners } from "../../../src/architecture/crossGableHall";
import type { CrossGableHall } from "../../../src/architecture/crossGableHall";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { placedIn } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const INDOOR_TRACK_ID = 117021876;

const HALL: CrossGableHall = {
  corner: { x: -1498.6, z: 128.3 }, along: { x: 0.3192, z: 0.9477 }, length: 111.5, width: 61.4, crossRidges: 3,
  heights: { valley: 14.41, gable: 22.9, ridge: 24.41 }, eaveOut: 1.2, foot: 2.5, sill: 12.3, brick: "brownBrick",
};
const FLOOR = 10.15;
const ENTRANCE = { half: 6.5, pier: 2.4, doorHead: 13.1, screenBelowRoof: 0.7, columns: 18, rows: 15, signRise: 1.9 } as const;
const PIER_HALF = { side: 2.6, back: 4 } as const;

export const indoorTrackWalls: readonly Ring[] = [hallCorners(HALL).map(({ x, z }) => [x, z] as const)];

const FRONT = gableWallOf(HALL, "end");
const MIDDLE = FRONT.frame.width / 2;
export const INDOOR_TRACK_SIGN = placedIn(FRONT.frame, MIDDLE - ENTRANCE.half - ENTRANCE.pier / 2, FLOOR + ENTRANCE.signRise, 0.56);

export function buildIndoorTrack(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addCrossGableRoof(kit, HALL);
  for (const side of ["near", "far"] as const) addGableWall(kit, HALL, { side, pierHalf: PIER_HALF.side });
  addGableWall(kit, HALL, { side: "start", pierHalf: PIER_HALF.back });
  addFront(kit);
  return kit.build();
}

function addFront(kit: Kit): void {
  const { half, pier, doorHead, screenBelowRoof, columns, rows } = ENTRANCE;
  const [left, right] = [MIDDLE - half, MIDDLE + half];
  addGableWall(kit, HALL, { side: "end", pierHalf: null });
  for (const inner of [left - pier, right]) addPier(kit, FRONT, { left: inner, right: inner + pier, bottom: HALL.foot, material: HALL.brick });
  addDiamondScreen(kit, FRONT.frame, { left, right, bottom: doorHead + 0.35, top: FRONT.topAt(left) - screenBelowRoof, columns, rows, back: 0.62 });
  addBox(kit, FRONT.frame, "bronze", { x: MIDDLE, bottom: doorHead, top: doorHead + 0.35, width: 2 * half, back: 0.2, front: 1.1 });
  addBox(kit, FRONT.frame, "bronze", { x: MIDDLE, bottom: FLOOR, top: doorHead, width: 2 * half, back: 0.2, front: 0.24 });
  addCurtain(kit, { ...FRONT.frame, matrix: placedIn(FRONT.frame, 0, 0, 0.22) }, { left, right, bottom: FLOOR, top: doorHead, columns: 10, rows: 2, frameMaterial: "bronze" });
  for (const x of [-4.6, -2, 2, 4.6]) addGlassDoors(kit, { ...FRONT.frame, matrix: placedIn(FRONT.frame, 0, 0, 0.22) }, { x: MIDDLE + x, floor: FLOOR });
}
