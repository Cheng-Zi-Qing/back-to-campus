import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { PlanPoint } from "./parts";
import { addRibbonWalls } from "./ribbonTower";
import { addFlatTop } from "./windowedBlock";

export type StripedWalls = Readonly<{
  outline: readonly PlanPoint[]; edges: readonly number[]; sills: readonly number[]; windowHeight: number; bottom: number; top: number;
  wall: FacadeMaterial; stripe: FacadeMaterial; trim: FacadeMaterial; hasCrown: boolean; lowestGlass?: FacadeMaterial;
}>;
const STRIPE = { height: 0.6, front: 0.03 } as const;
const CROWN = { from: 0.75, to: 0.2 } as const;
const PANE = 1.35;

export function addStripedRibbonWalls(kit: Kit, { outline, edges, sills, windowHeight, bottom, top, wall, stripe, trim, hasCrown, lowestGlass = "groundFacingGlass" }: StripedWalls): void {
  addRibbonWalls(kit, { outline, edges, ribbons: sills.map((sill) => [sill, sill + windowHeight] as const), bottom, top, wall, frameMaterial: trim, pane: PANE, lowestGlass });
  const stripes = [...sills.map((sill) => [sill - STRIPE.height, sill] as const), ...(hasCrown ? [[top - CROWN.from, top - CROWN.to] as const] : [])];
  for (const edge of edges) {
    const frame = facadeFrame(requirePresent(outline[edge], "corner"), requirePresent(outline[(edge + 1) % outline.length], "next corner"));
    for (const [low, high] of stripes) addBox(kit, frame, stripe, { x: frame.width / 2, bottom: low, top: high, width: frame.width + 2 * STRIPE.front, back: -0.2, front: STRIPE.front });
  }
  addFlatTop(kit, { outline, top: top + 0.02, drop: 0.01, wall, trim });
}
