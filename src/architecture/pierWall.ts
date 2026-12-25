import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { wallGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type PierStrip = Readonly<{ x: number; width: number; bottom: number; windows: readonly (readonly [sill: number, head: number])[] }>;
export type PierWall = Readonly<{ bottom: number; top: number; strips: readonly PierStrip[]; brick?: FacadeMaterial; panel?: FacadeMaterial }>;

const REVEAL = 0.18;
const RIB = { width: 0.16, out: 0.12 } as const;
const HOPPER = 0.32;
const FRAME = 0.06;

export function addPierWall(kit: Kit, frame: FacadeFrame, { bottom, top, strips, brick = "redBrick", panel = "sandPrecast" }: PierWall): void {
  const openings = strips.map(({ x, width, bottom: foot }) => ({ x, width, bottom: foot, height: top - foot }));
  kit.add(brick, wallGeometry({ width: frame.width, bottom, top, openings, reveal: REVEAL }), frame.matrix);
  for (const strip of strips) {
    const { x, width, bottom: foot } = strip;
    for (const side of [-1, 1]) addBox(kit, frame, brick, { x: x + side * (width + RIB.width) / 2, bottom: foot, top, width: RIB.width, back: 0, front: RIB.out });
    const solid = [foot, ...strip.windows.flat(), top];
    for (let index = 0; index < solid.length; index += 2) addBox(kit, frame, panel, { x, bottom: solid[index] ?? foot, top: solid[index + 1] ?? top, width, back: -REVEAL - 0.1, front: -REVEAL });
    for (const window of strip.windows) addWindow(kit, frame, { x, width, window });
  }
}

function addWindow(kit: Kit, frame: FacadeFrame, { x, width, window: [sill, head] }: Readonly<{ x: number; width: number; window: readonly [number, number] }>): void {
  const front = -REVEAL - 0.03;
  addBox(kit, frame, "glass", { x, bottom: sill, top: head, width, back: -REVEAL - 0.1, front: front - 0.03 });
  for (const level of [sill, sill + HOPPER, head - FRAME]) addBox(kit, frame, "lightMetal", { x, bottom: level, top: level + FRAME, width, back: front - 0.04, front });
  for (const side of [-1, 1]) addBox(kit, frame, "lightMetal", { x: x + side * (width - FRAME) / 2, bottom: sill, top: head, width: FRAME, back: front - 0.04, front });
}
