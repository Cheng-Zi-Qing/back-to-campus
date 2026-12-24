import { addCurtain } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, wallGeometry } from "./parts";
import type { FacadeFrame, Opening } from "./parts";

export type GlazedOpening = Readonly<{ opening: Opening; columns: number; rows: number }>;
export type GlazedWall = Readonly<{ foot: number; top: number; wall: FacadeMaterial; frameMaterial: FacadeMaterial; depth: number; glazing: readonly GlazedOpening[] }>;

export const setBack = (frame: FacadeFrame, depth: number): FacadeFrame => ({ width: frame.width, matrix: placedIn(frame, 0, 0, -depth) });

export function addGlazedWall(kit: Kit, frame: FacadeFrame, { foot, top, wall, frameMaterial, depth, glazing }: GlazedWall): void {
  kit.add(wall, wallGeometry({ width: frame.width, bottom: foot, top, openings: glazing.map(({ opening }) => opening), reveal: depth }), frame.matrix);
  const behind = setBack(frame, depth);
  for (const { opening: { x, bottom, width, height }, columns, rows } of glazing) {
    addCurtain(kit, behind, { left: x - width / 2, right: x + width / 2, bottom, top: bottom + height, columns, rows, frameMaterial });
  }
}

export const evenly = ({ count, start, pitch }: Readonly<{ count: number; start: number; pitch: number }>): readonly number[] => Array.from({ length: count }, (_, index) => start + index * pitch);
