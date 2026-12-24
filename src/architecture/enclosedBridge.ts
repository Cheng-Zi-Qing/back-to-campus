import { Vector3 } from "three";
import { addPlane } from "./curvedBands";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { addBar } from "./leaningWall";
import { addPlainWall, cornersOf } from "./parapetBlock";

export type EnclosedBridge = Readonly<{
  plot: Plot; sides: readonly Side[]; bottom: number; sill: number; head: number; top: number;
  solid: FacadeMaterial; frameMaterial: FacadeMaterial; bay: number; slant: number;
}>;
const GLASS_BACK = 0.25;

export function addEnclosedBridge(kit: Kit, { plot, sides, bottom, sill, head, top, solid, frameMaterial, bay, slant }: EnclosedBridge): void {
  for (const side of sides) {
    const frame = frameOf(plot, side);
    addPlainWall(kit, frame, { bottom, top: sill, material: solid });
    addPlainWall(kit, frame, { bottom: head, top, material: solid });
    addBox(kit, frame, solid, { x: frame.width / 2, bottom: sill - 0.1, top: sill, width: frame.width, back: -GLASS_BACK, front: 0 });
    addBox(kit, frame, solid, { x: frame.width / 2, bottom: head, top: head + 0.1, width: frame.width, back: -GLASS_BACK, front: 0 });
    addBox(kit, frame, "curtainGlass", { x: frame.width / 2, bottom: sill, top: head, width: frame.width, back: -GLASS_BACK, front: -GLASS_BACK + 0.04 });
    const count = Math.max(1, Math.round(frame.width / bay));
    for (let index = 0; index <= count; index++) {
      const x = (index * frame.width) / count;
      const lean = index % 2 === 0 ? slant : -slant;
      const ends = [new Vector3(x, sill, -GLASS_BACK + 0.08), new Vector3(Math.min(frame.width, Math.max(0, x + lean)), head, -GLASS_BACK + 0.08)] as const;
      addBar(kit, frameMaterial, [ends[0].applyMatrix4(frame.matrix), ends[1].applyMatrix4(frame.matrix)]);
    }
  }
  addPlane(kit, { outline: cornersOf(plot), height: bottom, material: solid, facing: "down" });
  addPlane(kit, { outline: cornersOf(plot), height: top, material: solid, facing: "up" });
}
