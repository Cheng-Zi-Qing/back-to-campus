import { addPlane } from "./curvedBands";
import { requirePresent } from "../invariant";
import { addBox, addCurtain } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { setBack } from "./glazedWall";
import { addPlainWall, cornersOf } from "./parapetBlock";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";
import { addFlatTop } from "./windowedBlock";

type Layer = readonly [bottom: number, top: number];
export type RibbonTower = Readonly<{
  plot: Plot; sides: readonly Side[]; ribbons: readonly Layer[]; bottom: number; top: number;
  wall: FacadeMaterial; frameMaterial: FacadeMaterial; pane: number; shade?: number; parapet?: number; lowestGlass?: FacadeMaterial;
}>;
export type RibbonWalls = Omit<RibbonTower, "plot" | "sides"> & Readonly<{ outline: readonly PlanPoint[]; edges: readonly number[] }>;
const EDGE_OF: Readonly<Record<Side, number>> = { north: 0, east: 1, south: 2, west: 3 };
const SET_BACK = 0.3;
const SHADE = { below: 0.4, thick: 0.09 } as const;

export function spandrelsOf({ ribbons, bottom, top }: Pick<RibbonTower, "ribbons" | "bottom" | "top">): readonly Layer[] {
  const rising = [...ribbons].sort(([a], [b]) => a - b);
  const starts = [bottom, ...rising.map(([, head]) => head)];
  const ends = [...rising.map(([sill]) => sill), top];
  return starts.map((start, index): Layer => [start, ends[index] ?? top]).filter(([low, high]) => high > low);
}

export function addRibbonTower(kit: Kit, { plot, sides, ...look }: RibbonTower): void {
  addRibbonWalls(kit, { ...look, outline: cornersOf(plot), edges: sides.map((side) => EDGE_OF[side]) });
}

export function addRibbonWalls(kit: Kit, { outline, edges, ribbons, bottom, top, wall, frameMaterial, pane, shade = 0, parapet = 0, lowestGlass = "curtainGlass" }: RibbonWalls): void {
  const frames = edges.map((edge) => facadeFrame(requirePresent(outline[edge], "corner"), requirePresent(outline[(edge + 1) % outline.length], "next corner")));
  for (const [low, high] of spandrelsOf({ ribbons, bottom, top })) {
    for (const frame of frames) addPlainWall(kit, frame, { bottom: low, top: high, material: wall });
    addPlane(kit, { outline, height: low, material: wall, facing: "down" });
    if (parapet === 0 || high !== top) addPlane(kit, { outline, height: high, material: wall, facing: "up" });
  }
  if (parapet > 0) addFlatTop(kit, { outline, top, drop: parapet, wall, trim: wall });
  const lowestSill = Math.min(...ribbons.map(([sill]) => sill));
  for (const [sill, head] of ribbons) {
    const glass = sill === lowestSill ? lowestGlass : "curtainGlass";
    for (const outer of frames) {
      const frame = setBack(outer, SET_BACK);
      const width = outer.width - 2 * SET_BACK;
      addCurtain(kit, frame, { left: SET_BACK, right: SET_BACK + width, bottom: sill, top: head, columns: Math.max(1, Math.round(width / pane)), rows: 1, glass, frameMaterial });
      if (shade > 0) addBox(kit, frame, frameMaterial, { x: outer.width / 2, bottom: head - SHADE.below, top: head - SHADE.below + SHADE.thick, width: outer.width + 2 * shade, back: 0.1, front: SET_BACK + shade });
    }
  }
}
