import { addBox, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import { addBar } from "../../../src/architecture/spaceFrame";
import { addTempleFront } from "../../../src/architecture/templeFront";

const WALL_Z = -149.2;
const STAIR_WIDE = 2.3;
export const SOUTH_PORCH = { x: 92.35, floor: 4.3, grade: -0.25, landing: 3.6, stairRun: 8, stairWide: STAIR_WIDE, stairZ: WALL_Z + 0.36 + STAIR_WIDE / 2 } as const;
const PORCH = { half: 3.5, deep: 4.4, capital: 8.5, eaves: 9.7, peak: 11.3 } as const;
const STEPS = 26;
const RAIL = { high: 1, post: 1.6 } as const;
const FRAME = facadeFrame({ x: SOUTH_PORCH.x + 20, z: WALL_Z }, { x: SOUTH_PORCH.x - 20, z: WALL_Z });
const MIDDLE = 20;
const FOOT = -3;

export function addSouthPorch(kit: Kit, stone: FacadeMaterial): void {
  const { floor } = SOUTH_PORCH;
  addPodium(kit, stone);
  addTempleFront(kit, FRAME, { x: MIDDLE, width: 2 * PORCH.half, floor, capital: PORCH.capital, eaves: PORCH.eaves, peak: PORCH.peak, back: 0, front: PORCH.deep, columnsAt: [-3, -1.95, 1.95, 3], radius: 0.36, stone, roof: stone });
  for (const side of [-1, 1]) addBox(kit, FRAME, stone, { x: MIDDLE + side * 3, bottom: floor, top: PORCH.capital, width: 0.8, back: 0, front: 1 });
  addGlassDoors(kit, { width: FRAME.width, matrix: placedIn(FRAME, 0, 0, 0.12) }, { x: MIDDLE, floor, frameMaterial: "darkGreen", glass: "glass" });
  for (const side of [-1, 1] as const) addStair(kit, side, stone);
}

function addPodium(kit: Kit, stone: FacadeMaterial): void {
  const { floor, grade } = SOUTH_PORCH;
  for (const side of [-1, 1]) {
    addBox(kit, FRAME, stone, { x: MIDDLE + side * 2.35, bottom: FOOT, top: floor, width: 2.5, back: 0, front: PORCH.deep + 0.15 });
    for (let course = 0; course < 5; course++) addBox(kit, FRAME, stone, { x: MIDDLE + side * 2.35, bottom: floor - course * 0.86 - 0.79, top: floor - course * 0.86, width: 2.62, back: 0, front: PORCH.deep + 0.21 });
  }
  addBox(kit, FRAME, stone, { x: MIDDLE, bottom: floor - 1.2, top: floor, width: 2.4, back: 0, front: PORCH.deep + 0.15 });
  addBox(kit, FRAME, "bronze", { x: MIDDLE, bottom: grade - 0.5, top: floor - 1.2, width: 2.4, back: 0, front: 2.6 });
  for (const level of [0.35, 0.65, RAIL.high]) addBox(kit, FRAME, "darkGreen", { x: MIDDLE, bottom: floor + level - 0.03, top: floor + level, width: 3.2, back: PORCH.deep - 0.5, front: PORCH.deep - 0.45 });
}

function addStair(kit: Kit, side: -1 | 1, stone: FacadeMaterial): void {
  const { floor, grade, landing, stairRun } = SOUTH_PORCH;
  const [near, far] = [0.36, 0.36 + STAIR_WIDE];
  const tread = stairRun / STEPS;
  const rise = (floor - grade) / STEPS;
  for (let step = 0; step < STEPS; step++) {
    const x = MIDDLE + side * (landing + (step + 0.5) * tread);
    addBox(kit, FRAME, stone, { x, bottom: FOOT, top: floor - (step + 1) * rise, width: tread, back: near, front: far });
    if (step % 5 === 0) addBox(kit, FRAME, stone, { x: MIDDLE + side * (landing + (step + 2.5) * tread), bottom: FOOT, top: floor - step * rise + 0.12, width: 5 * tread, back: far, front: far + 0.35 });
  }
  const railAt = (share: number, above: number) => {
    const { elements } = placedIn(FRAME, MIDDLE + side * (landing + share * stairRun), floor - share * (floor - grade) + above, far + 0.17);
    return [elements[12], elements[13], elements[14]] as const;
  };
  for (const above of [0.5, 0.8, 1.1]) addBar(kit, { from: railAt(0, above), to: railAt(1, above) }, { material: "darkGreen", thickness: 0.05 });
  const posts = Math.round(stairRun / RAIL.post);
  for (let post = 0; post <= posts; post++) addBar(kit, { from: railAt(post / posts, 0), to: railAt(post / posts, 1.1) }, { material: "darkGreen", thickness: 0.06 });
  addLampPier(kit, { along: MIDDLE + side * (landing + stairRun + 0.6), top: 2.6, stone });
  addLampPier(kit, { along: MIDDLE + side * (landing + 0.55), top: floor + 1.9, stone });
}

function addLampPier(kit: Kit, { along: x, top, stone }: Readonly<{ along: number; top: number; stone: FacadeMaterial }>): void {
  const middle = 0.36 + STAIR_WIDE + 0.55;
  addBox(kit, FRAME, stone, { x, bottom: FOOT, top, width: 1, back: middle - 0.5, front: middle + 0.5 });
  addBox(kit, FRAME, stone, { x, bottom: top - 0.35, top: top - 0.1, width: 1.16, back: middle - 0.58, front: middle + 0.58 });
  addBox(kit, FRAME, "downlight", { x, bottom: top + 0.2, top: top + 0.85, width: 0.36, back: middle - 0.18, front: middle + 0.18 });
  for (const [bottom, high, wide] of [[0, 0.2, 0.5], [0.85, 1, 0.74], [1, 1.12, 0.46]] as const) addBox(kit, FRAME, "darkGreen", { x, bottom: top + bottom, top: top + high, width: wide, back: middle - wide / 2, front: middle + wide / 2 });
  for (const [across, out] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) addBox(kit, FRAME, "darkGreen", { x: x + across * 0.24, bottom: top + 0.2, top: top + 0.85, width: 0.07, back: middle + out * 0.24 - 0.035, front: middle + out * 0.24 + 0.035 });
}
