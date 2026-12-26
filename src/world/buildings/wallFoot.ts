import { drawnHeight } from "../drawnGround";
import type { Building } from "../mapPackage";
import type { GroundHeight } from "./massing";

const FOUNDATION_METERS = 3;
const SUNK_METERS = 0.3;
const STEP = 1;

export function wallFoot({ ground, ring }: Pick<Building, "ground" | "ring">, groundAt: GroundHeight): number {
  const drawn = drawnHeight(groundAt);
  const beside = ring.flatMap(([toX, toZ], index) => {
    const [fromX, fromZ] = ring.at(index - 1) ?? [toX, toZ];
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / STEP));
    return Array.from({ length: steps }, (_, step) => drawn(fromX + ((toX - fromX) * step) / steps, fromZ + ((toZ - fromZ) * step) / steps));
  });
  return Math.min(ground - FOUNDATION_METERS, Math.min(...beside) - SUNK_METERS);
}
