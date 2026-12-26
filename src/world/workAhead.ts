import { breathe } from "../app/breathe";
import { remembered } from "../remembered";
import { planBrickRoads } from "./brickRoads";
import type { MapSummary } from "./mapPackage";
import { planPavingLay } from "./pavingLay";
import { planJoints } from "./streets/planJoints";
import { planMarkings } from "./streets/planMarkings";

export const layOfPaving = remembered(planPavingLay);
export const brickRoads = remembered(planBrickRoads);
export const jointsOf = remembered(planJoints);
export const markingsOf = remembered(planMarkings);

export async function workAhead({ lines, areaMeters }: MapSummary): Promise<void> {
  for (const step of [() => layOfPaving(lines, areaMeters), () => brickRoads(lines, areaMeters), () => jointsOf(lines), () => markingsOf(lines)]) {
    await breathe();
    step();
  }
}
