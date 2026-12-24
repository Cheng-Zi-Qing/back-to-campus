import { addBand, addPlane, addWall } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { requirePresent } from "../invariant";
import { facadeFrame, offsetPath, sweepGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, Opening, PlanPoint } from "./parts";

export type SlabRoof = Readonly<{
  outline: readonly PlanPoint[];
  slab: Readonly<{ bottom: number; top: number; out: number; surface?: number }>;
  storey: Readonly<{ bottom: number; band: number }>;
  slits: Readonly<{ sill: number; height: number; width: number; pitch: number }>;
  wall: FacadeMaterial;
  trim: FacadeMaterial;
}>;
const LEAST_MARGIN = 1.2;
const SLIT_REVEAL = 0.35;
const BAND_OUT = 0.14;
const RIM = 0.45;

export function slitsAlong(length: number, { sill, height, width, pitch }: SlabRoof["slits"]): readonly Opening[] {
  const count = Math.max(0, Math.floor((length - 2 * LEAST_MARGIN - width) / pitch) + 1);
  return Array.from({ length: count }, (_, index) => ({ x: length / 2 + (index - (count - 1) / 2) * pitch, bottom: sill, width, height }));
}

export const edgesOf = (outline: readonly PlanPoint[]): readonly FacadeFrame[] =>
  outline.map((from, index) => facadeFrame(from, requirePresent(outline[(index + 1) % outline.length], "next corner")));

export function addSlabRoof(kit: Kit, { outline, slab, storey, slits, wall, trim }: SlabRoof): void {
  const { bottom: slabFoot, top, out, surface = top } = slab;
  const edge = offsetPath(outline, true, out);
  addBand(kit, { outline: edge, bottom: slabFoot, top: surface, edge: trim, underside: trim });
  if (surface < top) {
    addWall(kit, { path: edge, closed: true, bottom: surface, top, material: trim });
    kit.add(trim, sweepGeometry({ path: edge, closed: true, profile: [{ out: 0, y: top }, { out: -RIM, y: top }, { out: -RIM, y: surface }] }));
  }
  for (const frame of edgesOf(outline)) {
    const openings = slitsAlong(frame.width, slits);
    kit.add(wall, wallGeometry({ width: frame.width, bottom: storey.bottom, top: slab.bottom, openings, reveal: SLIT_REVEAL }), frame.matrix);
    for (const { x, bottom, width, height } of openings) addBox(kit, frame, "glass", { x, bottom, top: bottom + height, width, back: -SLIT_REVEAL - 0.03, front: -SLIT_REVEAL });
  }
  const [low, high] = [storey.bottom, storey.bottom + storey.band];
  kit.add(trim, sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: low }, { out: BAND_OUT, y: low }, { out: BAND_OUT, y: high }, { out: 0, y: high }] }));
  addPlane(kit, { outline, height: low, material: trim, facing: "down" });
}
