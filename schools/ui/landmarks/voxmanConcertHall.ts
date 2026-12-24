import { BoxGeometry, Matrix4 } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { placedIn } from "../../../src/architecture/parts";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import { CONCERT_HALL, FOOT, SKIN } from "./voxmanPlan";

const PANELS = { count: 18, gap: 0.3, thick: 0.3, near: 0.12, tilt: -0.13 } as const;
export const PANEL_BOTTOMS = [-0.59, -0.81, -0.96, -1.11, -1.23, -1.41, -1.64, -1.71, -1.83, -1.94, -1.83, -1.71, -1.6, -1.45, -1.3, -1.08, -0.89, -0.48] as const;
const UPPER_SLITS = [null, 8.2, 7.2, 5.5, 5.5, 5.4, 5, 4.6, 4.5, 4.4, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2, null] as const;
const UPPER_SLIT_TOP = 15.65;
const LOWER_SLITS = { count: 10, bottom: 1, top: 4 } as const;
const BASE: Plot = { x: [CONCERT_HALL.plot.x[0], CONCERT_HALL.plot.x[1]], z: [396.4, CONCERT_HALL.plot.z[1]] };
const BASE_GLASS_TO = 22;
const BASE_WINDOWS_AT = [28, 31.5, 34.9] as const;
const SIDE_FINS = { apart: 0.42, wide: 0.08, out: 0.16 } as const;

export function addConcertHall(kit: Kit): void {
  const { plot, top, soffit } = CONCERT_HALL;
  addParapetBlock(kit, { plot, foot: soffit, top, drop: 0.5, wall: SKIN, coping: "steel" });
  addPlane(kit, { outline: cornersOf(plot), height: soffit, material: "metalPanel", facing: "down" });
  addTiltedPanels(kit);
  addEastReturn(kit);
  addGroundFloor(kit);
}

function addTiltedPanels(kit: Kit): void {
  const { plot, top } = CONCERT_HALL;
  const frame = frameOf(plot, "north");
  const pitch = frame.width / PANELS.count;
  PANEL_BOTTOMS.forEach((bottom, index) => {
    const width = pitch - PANELS.gap;
    const center = placedIn(frame, index * pitch + width / 2, (bottom + top) / 2, PANELS.near + PANELS.thick / 2).multiply(new Matrix4().makeRotationY(PANELS.tilt));
    kit.add(SKIN, new BoxGeometry(width, top - bottom, PANELS.thick), center);
    if (index === PANELS.count - 1) return;
    const slot = (index + 1) * pitch - PANELS.gap / 2;
    const strip = (material: FacadeMaterial, [low, high]: readonly [number, number], front: number): void => addBox(kit, frame, material, { x: slot, bottom: low, top: high, width: PANELS.gap, back: 0, front });
    strip("paleMetal", [bottom, top - 0.6], 0.1);
    strip("downlight", [top - 0.9, top - 0.78], 0.24);
    const upper = UPPER_SLITS[index];
    if (upper !== null && upper !== undefined) strip("glass", [upper, UPPER_SLIT_TOP], 0.14);
    if (index < LOWER_SLITS.count) strip("glass", [LOWER_SLITS.bottom, LOWER_SLITS.top], 0.14);
  });
}

function addEastReturn(kit: Kit): void {
  const { plot, top, soffit } = CONCERT_HALL;
  const frame = frameOf({ x: plot.x, z: [plot.z[0], 397.4] }, "east");
  const count = Math.floor(frame.width / SIDE_FINS.apart);
  addBox(kit, frame, "fin", { x: frame.width / 2, bottom: soffit, top: top - 0.5, width: frame.width, back: 0, front: 0.03 });
  for (let index = 0; index < count; index++) addBox(kit, frame, "paleMetal", { x: ((index + 0.5) * frame.width) / count, bottom: soffit, top: top - 0.2, width: SIDE_FINS.wide, back: 0, front: SIDE_FINS.out });
}

function addGroundFloor(kit: Kit): void {
  const top = CONCERT_HALL.soffit;
  const north = frameOf(BASE, "north");
  addWindowedWall(kit, north, { foot: FOOT, top, wall: "precast", trim: "precast", frameMaterial: "steel", windows: BASE_WINDOWS_AT.map((x) => ({ opening: { x, bottom: -3, width: 2.2, height: 1.6 }, panes: [1, 1] })) });
  addCurtain(kit, north, { left: 0, right: BASE_GLASS_TO, bottom: -4.4, top, columns: 9, rows: 3 });
  addGlassDoors(kit, north, { x: 40.5, floor: -4.35, frameMaterial: "steel" });
  addPlainWall(kit, frameOf(BASE, "west"), { bottom: FOOT, top, material: "precast" });
}
