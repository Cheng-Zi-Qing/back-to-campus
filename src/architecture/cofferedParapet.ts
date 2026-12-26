import { requirePresent } from "../invariant";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, sweepGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type CofferedParapet = Readonly<{ path: readonly PlanPoint[]; closed: boolean; bottom: number; top: number; drop: number; bay: number; stone: FacadeMaterial }>;
export const COFFER = { deep: 0.36, sill: 0.14, lip: 0.2, thick: 0.6, rib: 0.22 } as const;
const CLOSEST_TO_CORNER = 0.6;

export function cofferRibs(length: number, bay: number): readonly number[] {
  const count = Math.round(length / bay);
  return Array.from({ length: Math.max(0, count - 1) }, (_, index) => ((index + 1) * length) / count);
}

export function addCofferedParapet(kit: Kit, { path, closed, bottom, top, drop, bay, stone }: CofferedParapet): void {
  const { deep, sill, lip, thick, rib } = COFFER;
  const [low, high] = [bottom + sill, top - lip];
  kit.add(stone, sweepGeometry({
    path, closed,
    profile: [
      { out: 0, y: bottom }, { out: 0, y: low }, { out: -deep, y: low }, { out: -deep, y: high }, { out: 0, y: high },
      { out: 0, y: top }, { out: -thick, y: top }, { out: -thick, y: top - drop },
    ],
  }));
  const ends = closed ? [...path, requirePresent(path[0], "first corner")] : path;
  ends.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(ends[index], "corner"), to);
    for (const x of cofferRibs(frame.width, bay)) {
      if (Math.min(x, frame.width - x) > CLOSEST_TO_CORNER) addBox(kit, frame, stone, { x, width: rib, bottom: low, top: high, back: -deep, front: -0.01 });
    }
  });
}
