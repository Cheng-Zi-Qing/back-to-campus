import { requirePresent } from "../invariant";
import { addPlane } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type HeightAt = (spot: PlanPoint) => number;
export type MeasuredSpot = PlanPoint & Readonly<{ y: number }>;
export type TiltedSlab = Readonly<{ outline: readonly PlanPoint[]; heightAt: HeightAt; thick: number; material: FacadeMaterial }>;
export type GlassUnderRoof = Readonly<{ path: readonly PlanPoint[]; bottom: number; topAt: HeightAt; pane: number; frameMaterial: FacadeMaterial }>;
const BAR = { wide: 0.08, back: -0.02, front: 0.1 } as const;
const RAIL_SHARE = 0.36;

export function planeThrough([a, b, c]: readonly [MeasuredSpot, MeasuredSpot, MeasuredSpot]): HeightAt {
  const [bx, bz, by, cx, cz, cy] = [b.x - a.x, b.z - a.z, b.y - a.y, c.x - a.x, c.z - a.z, c.y - a.y];
  const spread = bx * cz - cx * bz;
  const eastward = (by * cz - cy * bz) / spread;
  const southward = (bx * cy - cx * by) / spread;
  return ({ x, z }) => a.y + eastward * (x - a.x) + southward * (z - a.z);
}

const edgesOf = (outline: readonly PlanPoint[]) => outline.map((from, index) => [from, requirePresent(outline[(index + 1) % outline.length], "next corner")] as const);

export function addTiltedSlab(kit: Kit, { outline, heightAt, thick, material }: TiltedSlab): void {
  addPlane(kit, { outline, height: heightAt, material, facing: "up" });
  addPlane(kit, { outline, height: (spot) => heightAt(spot) - thick, material, facing: "down" });
  kit.add(material, quadsGeometry(edgesOf(outline).map(([from, to]) => {
    const [high, low] = [heightAt(from), heightAt(to)];
    return [[to.x, low - thick, to.z], [from.x, high - thick, from.z], [from.x, high, from.z], [to.x, low, to.z]] as const;
  })));
}

export function addGlassUnderRoof(kit: Kit, { path, bottom, topAt, pane, frameMaterial }: GlassUnderRoof): void {
  path.slice(1).forEach((to, index) => {
    const from = requirePresent(path[index], "glass corner");
    const frame = facadeFrame(from, to);
    const [atTo, atFrom] = [topAt(to), topAt(from)];
    const topOver = (x: number): number => atTo + ((atFrom - atTo) * x) / frame.width;
    kit.add("curtainGlass", quadsGeometry([[[0, bottom, 0], [frame.width, bottom, 0], [frame.width, atFrom, 0], [0, atTo, 0]]]), frame.matrix);
    const columns = Math.max(1, Math.round(frame.width / pane));
    for (let column = 0; column <= columns; column++) {
      const x = (column * frame.width) / columns;
      addBox(kit, frame, frameMaterial, { x, bottom, top: topOver(x), width: BAR.wide, back: BAR.back, front: BAR.front });
    }
    const rail = bottom + (Math.min(atTo, atFrom) - bottom) * RAIL_SHARE;
    addBox(kit, frame, frameMaterial, { x: frame.width / 2, bottom: rail, top: rail + BAR.wide, width: frame.width, back: BAR.back, front: BAR.front });
  });
}
