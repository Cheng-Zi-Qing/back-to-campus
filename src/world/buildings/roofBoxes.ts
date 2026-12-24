import { requirePresent } from "../../invariant";
import type { Building } from "../mapPackage";
import { facingOut, hasPitchedRoof } from "./massing";
import { tintOf, wallFrame, writeBox } from "./meshWriter";
import type { Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import { footprintArea } from "./recipe";

const SUNK = 0.15;
const LARGE_SQUARE_METERS = 160;
const SHEET_TINT = tintOf("#a3a5a3");
const COPING_TINT = tintOf("#8d8f8d");
const COPING = { below: 0.1, above: 0.06, back: -0.2, front: 0.07 } as const;

const boxesOf = (building: Building): NonNullable<Building["roofBoxes"]> => (hasPitchedRoof(building) ? [] : building.roofBoxes ?? []);

export const roofBoxTops = (building: Building): Building[] =>
  boxesOf(building).map(({ ring, base, top }) => ({ ...building, ring: facingOut(ring), ground: base, eaves: top, isRoofMeasured: false, tiers: [], roofBoxes: [] }));

export function writeRoofBoxes(writers: Writers, building: Building, { wall, tint }: Pick<Recipe, "wall" | "tint">): void {
  for (const { ring, base, top } of boxesOf(building)) {
    const isLarge = footprintArea(ring) > LARGE_SQUARE_METERS;
    const corners = facingOut(ring).map(([x, z]) => ({ x, z }));
    corners.forEach((to, index) => {
      const { at, length } = wallFrame(requirePresent(corners.at(index - 1), "previous box corner"), to);
      const low = base - SUNK;
      writers[isLarge ? wall : "metal"].quad([at(0, low, 0), at(length, low, 0), at(length, top, 0), at(0, top, 0)], isLarge ? tintOf(tint) : SHEET_TINT, [0, low, length, top]);
      writeBox(writers.paint, { at }, { left: -COPING.front, right: length + COPING.front, bottom: top - COPING.below, top: top + COPING.above, back: COPING.back, front: COPING.front }, COPING_TINT);
    });
  }
}
