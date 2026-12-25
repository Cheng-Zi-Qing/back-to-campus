import { ExtrudeGeometry, Path, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type ArchCrown = "low" | "round" | "point";
export type LowArch = Readonly<{ x: number; width: number; sill: number; springing: number; rise: number; panes: readonly [columns: number, rows: number]; crown?: ArchCrown; isOpen?: boolean; trim?: FacadeMaterial; bars?: FacadeMaterial }>;
export type LowArchWall = Readonly<{ bottom: number; top: number; depth: number; wall: FacadeMaterial; trim: FacadeMaterial; arches: readonly LowArch[] }>;
const SURROUND = { wide: 0.24, front: 0.07 } as const;
const BAR = 0.07;
const GLASS_THICK = 0.03;

function trace<Line extends Path>(line: Line, { x, width, sill, springing, rise, crown = "low" }: Omit<LowArch, "panes" | "trim" | "bars">): Line {
  line.moveTo(x - width / 2, sill).lineTo(x + width / 2, sill).lineTo(x + width / 2, springing);
  if (crown === "round") line.absellipse(x, springing, width / 2, rise, 0, Math.PI, false);
  else if (crown === "point") line.lineTo(x, springing + rise).lineTo(x - width / 2, springing);
  else line.quadraticCurveTo(x, springing + 2 * rise, x - width / 2, springing);
  line.lineTo(x - width / 2, sill);
  return line;
}

const CROWN_SHARE: Readonly<Record<ArchCrown, (across: number) => number>> = {
  low: (across) => 1 - across ** 2,
  round: (across) => Math.sqrt(Math.max(0, 1 - across ** 2)),
  point: (across) => 1 - Math.abs(across),
};

export function addLowArchWall(kit: Kit, frame: FacadeFrame, { bottom, top, depth, wall, trim, arches }: LowArchWall): void {
  const face = new Shape().moveTo(0, bottom).lineTo(frame.width, bottom).lineTo(frame.width, top).lineTo(0, top).lineTo(0, bottom);
  face.holes.push(...arches.map((arch) => trace(new Path(), arch)));
  kit.add(wall, new ExtrudeGeometry(face, { depth, bevelEnabled: false }), placedIn(frame, 0, 0, -depth));
  for (const arch of arches) {
    addSurround(kit, frame, { arch, trim: arch.trim ?? trim, depth });
    if (arch.isOpen !== true) addPanes(kit, frame, { arch, depth });
  }
}

function addSurround(kit: Kit, frame: FacadeFrame, { arch, trim, depth }: Readonly<{ arch: LowArch; trim: FacadeMaterial; depth: number }>): void {
  const { width, springing } = arch;
  const ring = trace(new Shape(), { ...arch, width: width + 2 * SURROUND.wide, ...(arch.crown === undefined || arch.crown === "low" ? { springing: springing + SURROUND.wide } : { rise: arch.rise + SURROUND.wide }) });
  ring.holes.push(trace(new Path(), arch));
  kit.add(trim, new ExtrudeGeometry(ring, { depth: depth / 2 + SURROUND.front, bevelEnabled: false }), placedIn(frame, 0, 0, -depth / 2));
}

function addPanes(kit: Kit, frame: FacadeFrame, { arch, depth }: Readonly<{ arch: LowArch; depth: number }>): void {
  const { x, width, sill, springing, rise, panes: [columns, rows], crown = "low", bars = "sash" } = arch;
  const back = -depth * 0.8;
  kit.add("curtainGlass", new ExtrudeGeometry(trace(new Shape(), arch), { depth: GLASS_THICK, bevelEnabled: false }), placedIn(frame, 0, 0, back));
  for (let column = 0; column <= columns; column++) {
    const share = column / columns;
    addBox(kit, frame, bars, { x: x + (share - 0.5) * (width - BAR), bottom: sill, top: springing + rise * CROWN_SHARE[crown](2 * share - 1), width: BAR, back, front: back + BAR });
  }
  for (let row = 0; row <= rows; row++) {
    const y = sill + (row * (springing - sill)) / rows;
    addBox(kit, frame, bars, { x, bottom: y, top: y + BAR, width, back, front: back + BAR });
  }
}
