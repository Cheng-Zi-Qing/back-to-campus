import { addPlane, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { requirePresent } from "../../../src/invariant";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { HALL_DOOR } from "./memorialUnionHall";

const STONE = "smoothStone";
const FLOOR = -11.9;
const GRADE = -13.1;
const BACK_WALL = -145.2;
export const STONE_TOWER: Plot = { x: [-151, -142.3], z: [-188, -184] };
const STAIR_GLASS: Plot = { x: [-151, -144.2], z: [-184, -174.7] };
const UNDER_BOW: Plot = { x: [-151, BACK_WALL], z: [-205, -188] };
const BOW_FRONT: readonly PlanPoint[] = [{ x: -141.9, z: -205 }, { x: -140.6, z: -200.7 }, { x: -140, z: -196.5 }, { x: -140.3, z: -192.2 }, { x: -141.6, z: -188 }];
const BOW = { glassFoot: -9, glassTop: -0.4, shelf: 0.9, cap: 0.55, rows: 5, out: 0.35 } as const;
const CANOPY: Plot = { x: [-145, -138.4], z: [-191, -174.9] };
const CANOPY_LEVEL = { bottom: -10, top: -9.4 } as const;
const PLATFORM: Plot = { x: [BACK_WALL, -141], z: [-205, -174.9] };
const STEPS = { count: 7, tread: 0.32, z: [-186.5, -176] } as const;
const LETTERS = { width: 12.5, height: 1.15 } as const;
const BANNERS = [-202.4, -199.4, -196.3, -192] as const;

export const UNION_ENTRANCE_WALLS: readonly Ring[] = [STONE_TOWER, STAIR_GLASS, UNDER_BOW].map(ringOf);
export const memorialUnionDecks: readonly Deck[] = [
  { points: [{ x: PLATFORM.x[1] + STEPS.count * STEPS.tread, y: GRADE, z: (STEPS.z[0] + STEPS.z[1]) / 2 }, { x: PLATFORM.x[1], y: FLOOR, z: (STEPS.z[0] + STEPS.z[1]) / 2 }, { x: BACK_WALL, y: FLOOR, z: (STEPS.z[0] + STEPS.z[1]) / 2 }], width: STEPS.z[1] - STEPS.z[0], kind: "path" },
  { points: [{ x: HALL_DOOR.foot, y: HALL_DOOR.grade, z: HALL_DOOR.z }, { x: HALL_DOOR.landing, y: HALL_DOOR.floor, z: HALL_DOOR.z }, { x: HALL_DOOR.x, y: HALL_DOOR.floor, z: HALL_DOOR.z }], width: HALL_DOOR.width, kind: "path" },
];

const canopyFront = frameOf(CANOPY, "east");
export const MEMORIAL_UNION_LETTERS: Sign = {
  ...LETTERS, color: "#d9dcdc",
  lines: [{ text: "IOWA MEMORIAL UNION", font: "500 92px Futura, 'Century Gothic', sans-serif", baseline: 84 }],
  matrix: placedIn(canopyFront, canopyFront.width / 2, CANOPY_LEVEL.top + LETTERS.height / 2, -0.25),
};

export function addUnionEntrance(kit: Kit, foot: number): void {
  addParapetBlock(kit, { plot: STONE_TOWER, foot, top: 3.6, drop: 0.4, wall: STONE, coping: STONE });
  addStairGlass(kit, foot);
  addBow(kit, foot);
  addCanopy(kit);
  addPlatform(kit, foot);
}

function addStairGlass(kit: Kit, foot: number): void {
  const frame = frameOf(STAIR_GLASS, "east");
  addParapetBlock(kit, { plot: STAIR_GLASS, foot, top: -0.6, drop: 0.3, wall: STONE, coping: "lightMetal" });
  addCurtain(kit, frame, { left: 0, right: frame.width, bottom: CANOPY_LEVEL.top, top: -0.8, columns: 3, rows: 8 });
  for (const x of [2.6, 5.2]) addGlassDoors(kit, frame, { x, floor: FLOOR });
}

function addBow(kit: Kit, foot: number): void {
  const { glassFoot, glassTop, shelf, cap, rows, out } = BOW;
  const curve = smoothOutline(BOW_FRONT, { closed: false });
  const [first, last] = [requirePresent(curve[0], "bow start"), requirePresent(curve.at(-1), "bow end")];
  const outline = [...curve, { x: UNDER_BOW.x[0], z: last.z }, { x: UNDER_BOW.x[0], z: first.z }];
  addWall(kit, { path: curve, closed: false, bottom: glassFoot, top: glassTop, material: "curtainGlass" });
  curve.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(curve[index], "bow point"), to);
    addBox(kit, frame, "steel", { x: 0, bottom: glassFoot, top: glassTop, width: 0.07, back: 0, front: 0.1 });
    for (let row = 1; row < rows; row++) {
      const level = glassFoot + ((glassTop - glassFoot) * row) / rows;
      addBox(kit, frame, "steel", { x: frame.width / 2, bottom: level - 0.03, top: level + 0.03, width: frame.width, back: 0, front: 0.07 });
    }
  });
  for (const [bottom, top] of [[glassFoot - shelf, glassFoot], [glassTop, glassTop + cap]] as const) {
    kit.add("lightMetal", sweepGeometry({ path: curve, closed: false, profile: [{ out: 0, y: bottom }, { out, y: bottom + 0.15 }, { out, y: top }, { out: 0, y: top }] }));
    addPlane(kit, { outline, height: top, material: "roof", facing: "up" });
  }
  addPlane(kit, { outline, height: glassFoot - shelf, material: "lightMetal", facing: "down" });
  addBanners(kit);
  addUnderBow(kit, foot);
}

function addBanners(kit: Kit): void {
  for (const z of BANNERS) {
    const beyond = BOW_FRONT.reduce((nearest, point) => (Math.abs(point.z - z) < Math.abs(nearest.z - z) ? point : nearest));
    const frame = facadeFrame({ x: beyond.x + 0.12, z: z - 0.4 }, { x: beyond.x + 0.12, z: z + 0.4 });
    addBox(kit, frame, "goldPanel", { x: 0.4, bottom: -7.4, top: -1.6, width: 0.75, back: -0.02, front: 0.02 });
  }
}

function addUnderBow(kit: Kit, foot: number): void {
  addParapetBlock(kit, { plot: UNDER_BOW, foot, top: BOW.glassFoot - BOW.shelf + 0.05, drop: 0.05, wall: "redBrick", coping: STONE });
  const frame = frameOf(UNDER_BOW, "east");
  for (let index = 0; index < 5; index++) {
    const x = 2.2 + index * 3.1;
    addBox(kit, frame, STONE, { x, bottom: FLOOR, top: -9.95, width: 1.5, back: 0, front: 0.05 });
    addBox(kit, frame, "curtainGlass", { x, bottom: FLOOR + 0.1, top: -10.05, width: 1.2, back: 0.05, front: 0.09 });
  }
}

function addCanopy(kit: Kit): void {
  const { bottom, top } = CANOPY_LEVEL;
  const { width } = canopyFront;
  const deep = CANOPY.x[1] - CANOPY.x[0];
  addBox(kit, canopyFront, "lightMetal", { x: width / 2, bottom, top, width, back: -deep, front: 0 });
  addBox(kit, canopyFront, "steel", { x: width / 2, bottom: top - 0.12, top: top + 0.04, width: width + 0.16, back: -deep, front: 0.08 });
  for (let light = 0; light < 5; light++) addBox(kit, canopyFront, "downlight", { x: ((light + 0.5) * width) / 5, bottom: bottom - 0.02, top: bottom, width: 0.26, back: -2.4, front: -2.14 });
}

function addPlatform(kit: Kit, foot: number): void {
  const frame = frameOf(PLATFORM, "east");
  const deep = PLATFORM.x[1] - PLATFORM.x[0];
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: foot, top: FLOOR, width: frame.width, back: -deep, front: 0 });
  const [north, south] = STEPS.z;
  const middle = PLATFORM.z[1] - (north + south) / 2;
  for (let step = 1; step < STEPS.count; step++) addBox(kit, frame, "concrete", { x: middle, bottom: foot, top: FLOOR - (step * (FLOOR - GRADE)) / STEPS.count, width: south - north, back: 0, front: step * STEPS.tread });
  const railStart = PLATFORM.z[1] - north;
  for (const level of [0.5, 1]) addBox(kit, frame, "steel", { x: (railStart + frame.width) / 2, bottom: FLOOR + level - 0.03, top: FLOOR + level + 0.03, width: frame.width - railStart, back: -0.15, front: -0.1 });
  for (let post = 0; post <= 10; post++) addBox(kit, frame, "steel", { x: railStart + (post * (frame.width - railStart)) / 10, bottom: FLOOR, top: FLOOR + 1, width: 0.05, back: -0.15, front: -0.1 });
}
