import { requirePresent } from "../invariant";
import { addPlane } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type KerbedBed = Readonly<{ outline: readonly PlanPoint[]; groundAt: (spot: PlanPoint) => number; high: number; thick: number; kerb?: FacadeMaterial; soil?: FacadeMaterial }>;
const SUNK = 0.3;
const SOIL_BELOW = 0.04;

export function addKerbedBed(kit: Kit, { outline, groundAt, high, thick, kerb = "concrete", soil = "darkTimber" }: KerbedBed): void {
  const inner = offsetPath(outline, true, -thick);
  const topAt = (spot: PlanPoint): number => groundAt(spot) + high;
  const corner = (path: readonly PlanPoint[], index: number, lift: number): readonly [number, number, number] => {
    const spot = requirePresent(path[index % path.length], "bed corner");
    return [spot.x, topAt(spot) + lift, spot.z];
  };
  const quads = outline.flatMap((_, index) => {
    const next = index + 1;
    return [
      [corner(outline, next, -SUNK), corner(outline, index, -SUNK), corner(outline, index, 0), corner(outline, next, 0)],
      [corner(outline, next, 0), corner(outline, index, 0), corner(inner, index, 0), corner(inner, next, 0)],
      [corner(inner, index, -SUNK), corner(inner, next, -SUNK), corner(inner, next, 0), corner(inner, index, 0)],
    ] as const;
  });
  kit.add(kerb, quadsGeometry(quads));
  addPlane(kit, { outline: inner, height: (spot) => topAt(spot) - SOIL_BELOW, material: soil, facing: "up" });
}
