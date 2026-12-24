import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type WindowCooler = Readonly<{ x: number; sill: number; panel: number; frameMaterial: FacadeMaterial }>;
const COOLER = { panel: 0.62, wide: 0.72, high: 0.36, out: 0.3 } as const;

export function addWindowCooler(kit: Kit, frame: FacadeFrame, { x, sill, panel, frameMaterial }: WindowCooler): void {
  addBox(kit, frame, frameMaterial, { x, bottom: sill, top: sill + COOLER.panel, width: panel, back: -0.24, front: -0.16 });
  addBox(kit, frame, "lightMetal", { x, bottom: sill + 0.14, top: sill + 0.14 + COOLER.high, width: COOLER.wide, back: -0.2, front: COOLER.out });
}
