import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame, Opening } from "./parts";
import { addWindowCooler } from "./windowCooler";

export type Coolers = "both" | "left" | "right" | "none";
export type WindowStrip = Readonly<{ x: number; width: number; bottom: number; top: number; heads: readonly number[]; columns: number; coolers: Coolers; hasEdges: boolean }>;

export const STRIP_REVEAL = 0.2;
const EDGE = { wide: 0.17, front: 0.12 } as const;
const PANE = { high: 2, transom: 0.5, bar: 0.06 } as const;
const COOLER = { drop: 0.6, panel: 0.75 } as const;
const COOLER_SIDES: Readonly<Record<Coolers, readonly number[]>> = { both: [-1, 1], left: [-1], right: [1], none: [] };
const FRAME: FacadeMaterial = "bronzePanel";
const SPANDREL: FacadeMaterial = "bronze";

export function headsBetween({ first, pitch, top }: Readonly<{ first: number; pitch: number; top: number }>): readonly number[] {
  return Array.from({ length: Math.floor((top - first) / pitch) + 1 }, (_, storey) => first + storey * pitch);
}

export const stripOpening = ({ x, width, bottom, top }: WindowStrip): Opening => ({ x, width, bottom, height: top - bottom });

export function addWindowStrip(kit: Kit, frame: FacadeFrame, strip: WindowStrip): void {
  const { x, width, bottom, top, heads, columns, coolers, hasEdges } = strip;
  const glass = width - (hasEdges ? 2 * EDGE.wide : 0);
  addBox(kit, frame, SPANDREL, { x, bottom, top, width: glass, back: -STRIP_REVEAL - 0.05, front: -STRIP_REVEAL });
  if (hasEdges) for (const side of [-1, 1]) addBox(kit, frame, "precast", { x: x + (side * (width - EDGE.wide)) / 2, bottom, top, width: EDGE.wide, back: -STRIP_REVEAL, front: EDGE.front });
  for (const head of heads.filter((level) => level - PANE.high >= bottom - PANE.bar && level <= top + PANE.bar)) {
    addStorey(kit, frame, { x, glass, head, columns });
    for (const side of COOLER_SIDES[coolers]) {
      addWindowCooler(kit, frame, { x: x + side * (glass / 2 - COOLER.panel / 2), sill: head - COOLER.drop, panel: COOLER.panel, frameMaterial: FRAME });
    }
  }
}

function addStorey(kit: Kit, frame: FacadeFrame, { x, glass, head, columns }: Readonly<{ x: number; glass: number; head: number; columns: number }>): void {
  const sill = head - PANE.high;
  const [back, front] = [-STRIP_REVEAL, -STRIP_REVEAL + 0.06];
  addBox(kit, frame, "glass", { x, bottom: sill, top: head, width: glass, back, front: back + 0.02 });
  for (const level of [sill, head - PANE.transom, head]) addBox(kit, frame, FRAME, { x, bottom: level - PANE.bar / 2, top: level + PANE.bar / 2, width: glass, back, front });
  for (let column = 0; column <= columns; column++) addBox(kit, frame, FRAME, { x: x + (column / columns - 0.5) * (glass - PANE.bar), bottom: sill, top: head, width: PANE.bar, back, front });
}
