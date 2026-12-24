import { addBox, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { setBack } from "../../../src/architecture/glazedWall";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { BAY_CENTERS, FOOT, GROUND, MAIN, MAIN_EAVES } from "./medicalEducationOldPlan";

const BRICK = "brick";
const STONE = "precast";
const PORTAL = { half: 1.35, top: 11.2, width: 1.9, springing: 9.75, rise: 0.5, depth: 0.45 } as const;
const UPPER = { bottom: 12.1, height: 1.95 } as const;
const BAY = { half: 2.25, front: 1.6, deep: 1.3, top: 11.95, course: 10.75 } as const;

const upperWindow = (x: number, width: number): WindowSpot => ({ opening: { x, bottom: UPPER.bottom, width, height: UPPER.height }, panes: [3, 4] });

export function addMainFront(kit: Kit): void {
  const [west, east] = MAIN.x;
  const panels = [[west, -PORTAL.half], [PORTAL.half, east]] as const;
  for (const [from, to] of panels) {
    const windows = BAY_CENTERS.filter((center) => center > from && center < to).flatMap((center) => [center - 1, center + 1]).map((x) => upperWindow(x - from, 1.1));
    addWindowedWall(kit, facadeFrame({ x: to, z: 0 }, { x: from, z: 0 }), { foot: FOOT, top: MAIN_EAVES, wall: BRICK, trim: STONE, windows });
  }
  addPortal(kit);
  for (const center of BAY_CENTERS) addBay(kit, center);
  const front = frameOf(MAIN, "south");
  addBox(kit, front, "copper", { x: front.width / 2, bottom: MAIN_EAVES - 0.75, top: MAIN_EAVES - 0.52, width: front.width, back: 0, front: 0.46 });
}

function addPortal(kit: Kit): void {
  const frame = facadeFrame({ x: PORTAL.half, z: 0 }, { x: -PORTAL.half, z: 0 });
  const middle = frame.width / 2;
  addLowArchWall(kit, frame, { bottom: FOOT, top: PORTAL.top, depth: PORTAL.depth, wall: STONE, trim: STONE, arches: [{ x: middle, width: PORTAL.width, sill: GROUND, springing: PORTAL.springing, rise: PORTAL.rise, panes: [3, 1] }] });
  addBox(kit, frame, STONE, { x: middle, bottom: PORTAL.top - 0.2, top: PORTAL.top, width: frame.width + 0.3, back: 0, front: 0.2 });
  addGlassDoors(kit, setBack(frame, PORTAL.depth * 0.6), { x: middle, floor: GROUND, frameMaterial: "paleMetal" });
  addWindowedWall(kit, frame, { foot: PORTAL.top, top: MAIN_EAVES, wall: BRICK, trim: STONE, windows: [middle - 0.6, middle + 0.6].map((x) => upperWindow(x, 0.95)) });
}

function addBay(kit: Kit, center: number): void {
  const outline: readonly PlanPoint[] = [{ x: center - BAY.half, z: -0.1 }, { x: center + BAY.half, z: -0.1 }, { x: center + BAY.half, z: 0 }, { x: center + BAY.front, z: BAY.deep }, { x: center - BAY.front, z: BAY.deep }, { x: center - BAY.half, z: 0 }];
  const faces = [[2, 3], [3, 4], [4, 5]] as const;
  for (const [start, end] of faces) {
    const [from, to] = [outline[start], outline[end]];
    if (from === undefined || to === undefined) continue;
    const frame = facadeFrame(from, to);
    const isFront = start === 3;
    const windows = (isFront ? [-0.62, 0.62] : [0]).map((aside): WindowSpot => ({ opening: { x: frame.width / 2 + aside, bottom: 7.95, width: isFront ? 1 : 0.85, height: 2.35 }, panes: [3, 5] }));
    addWindowedWall(kit, frame, { foot: FOOT, top: BAY.top, wall: BRICK, trim: STONE, windows });
    addBox(kit, frame, STONE, { x: frame.width / 2, bottom: BAY.course, top: BAY.course + 0.18, width: frame.width + 0.1, back: 0, front: 0.1 });
  }
  addFlatTop(kit, { outline, top: BAY.top, drop: 0.5, wall: BRICK, trim: STONE });
}
