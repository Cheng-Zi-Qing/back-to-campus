import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addGlazedWall, evenly } from "../../../src/architecture/glazedWall";
import type { GlazedOpening } from "../../../src/architecture/glazedWall";
import { addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

const BRICK = "buffBrick";
const TRIM = "castStone";
const FOOT = -12;
const BAND_TOP = -2.5;
const EAVE = 12.6;
const TOP = 13.9;
const EAVE_OUT = 1.1;
const CORNERS: Readonly<Record<"notchNorth" | "northEast" | "southEast" | "southWest" | "notchWest" | "notch", PlanPoint>> = {
  notchNorth: { x: 386.3, z: -39.3 }, northEast: { x: 420.3, z: -39.3 }, southEast: { x: 420.3, z: -17.7 }, southWest: { x: 383, z: -17.7 }, notchWest: { x: 383, z: -35 }, notch: { x: 386.3, z: -35 },
};
const OUTLINE = [CORNERS.notchNorth, CORNERS.northEast, CORNERS.southEast, CORNERS.southWest, CORNERS.notchWest, CORNERS.notch] as const;
const EAVE_OUTLINE: readonly PlanPoint[] = [
  { x: 386.3 - EAVE_OUT, z: -39.3 - EAVE_OUT }, { x: 420.3, z: -39.3 - EAVE_OUT }, { x: 420.3, z: -17.7 + EAVE_OUT }, { x: 383 - EAVE_OUT, z: -17.7 + EAVE_OUT }, { x: 383 - EAVE_OUT, z: -35 - EAVE_OUT }, { x: 386.3 - EAVE_OUT, z: -35 - EAVE_OUT },
];
export const spenceWall: Ring = OUTLINE.map(({ x, z }) => [x, z] as const);

export const FINS_FROM_WEST = evenly({ count: 6, start: 3.9, pitch: 5.85 });
const STRIP = { beside: 0.78, width: 0.85, bottom: -2.2, height: 14.6, rows: 10 } as const;
const BASEMENT = { bottom: -3.95, height: 0.8 } as const;
const PENTHOUSES: readonly Plot[] = [{ x: [392, 413], z: [-31, -26.5] }, { x: [405, 412], z: [-38.3, -31] }];

export function addSpence(kit: Kit): void {
  OUTLINE.forEach((from, index) => {
    const to = OUTLINE[(index + 1) % OUTLINE.length] ?? from;
    const frame = facadeFrame(from, to);
    if (from === CORNERS.southEast) return addFinnedWall(kit, frame, FINS_FROM_WEST);
    if (from === CORNERS.notchNorth) return addFinnedWall(kit, frame, FINS_FROM_WEST.map((distance) => frame.width - distance + 3.3));
    addPlainWall(kit, frame, { bottom: BAND_TOP, top: EAVE, material: BRICK });
    addPlainWall(kit, frame, { bottom: FOOT, top: BAND_TOP, material: TRIM });
  });
  for (const [bottom, top] of [[EAVE, TOP]] as const) {
    EAVE_OUTLINE.forEach((from, index) => addPlainWall(kit, facadeFrame(from, EAVE_OUTLINE[(index + 1) % EAVE_OUTLINE.length] ?? from), { bottom, top, material: TRIM }));
    addPlane(kit, { outline: EAVE_OUTLINE, height: bottom, material: TRIM, facing: "down" });
    addFlatTop(kit, { outline: EAVE_OUTLINE, top, drop: 0.5, wall: TRIM, trim: TRIM });
  }
  for (const plot of PENTHOUSES) addParapetBlock(kit, { plot, foot: 13, top: 17, drop: 0.3, wall: TRIM, coping: TRIM });
}

function addFinnedWall(kit: Kit, frame: FacadeFrame, fins: readonly number[]): void {
  const beside = fins.flatMap((x) => [x - STRIP.beside, x + STRIP.beside]);
  const strips = beside.map((x): GlazedOpening => ({ opening: { x, bottom: STRIP.bottom, width: STRIP.width, height: STRIP.height }, columns: 1, rows: STRIP.rows }));
  addGlazedWall(kit, frame, { foot: BAND_TOP, top: EAVE, wall: BRICK, frameMaterial: "steel", depth: 0.3, glazing: strips });
  const pitch = STRIP.height / STRIP.rows;
  for (const x of beside) {
    for (let row = 1; row < STRIP.rows; row += 2) addBox(kit, frame, "door", { x, bottom: STRIP.bottom + row * pitch, top: STRIP.bottom + (row + 1) * pitch, width: STRIP.width, back: -0.3, front: -0.12 });
  }
  const basement = fins.slice(1).map((x, index): GlazedOpening => {
    const before = fins[index] ?? x;
    return { opening: { x: (x + before) / 2, ...BASEMENT, width: Math.abs(x - before) - 0.9 }, columns: 4, rows: 1 };
  });
  addGlazedWall(kit, frame, { foot: FOOT, top: BAND_TOP, wall: TRIM, frameMaterial: "steel", depth: 0.25, glazing: basement });
  addBox(kit, frame, TRIM, { x: frame.width / 2, bottom: BAND_TOP, top: BAND_TOP + 0.3, width: frame.width, back: 0, front: 0.12 });
  for (const x of fins) addBox(kit, frame, TRIM, { x, bottom: FOOT, top: EAVE, width: 0.5, back: 0, front: 0.75 });
}
