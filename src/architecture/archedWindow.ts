import { ExtrudeGeometry, Path, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { gabledWallGeometry } from "./gabledWall";
import { arcHeight } from "./keyedHead";
import { placedIn } from "./parts";
import type { FacadeFrame, Opening } from "./parts";
import { alongFace, frameOn } from "./planFace";
import type { FaceSpan, PlanFace } from "./planFace";

type Spot = readonly [x: number, y: number];
export type ArchedOpening = Opening & Readonly<{ rise: number }>;
export type ArchedSpan = FaceSpan & Readonly<{ rise: number }>;
export type ArchedWall = Readonly<{ face: PlanFace; from: number; to: number; foot: number; top: number | ((along: number) => number); bends?: readonly number[]; material: FacadeMaterial; arches?: readonly ArchedSpan[]; openings?: readonly FaceSpan[]; reveal?: number }>;
export type ArchedWindow = ArchedOpening & Readonly<{ frame: FacadeMaterial; glass: FacadeMaterial; rails?: readonly number[]; border?: number; back?: number; deep?: number }>;

const STEPS = 14;
const GLASS_THICK = 0.015;

export function archOutline({ x, bottom, width, height, rise }: ArchedOpening): readonly Spot[] {
  const spring = bottom + height - rise;
  const head = Array.from({ length: STEPS + 1 }, (_, step): Spot => {
    const aside = width / 2 - (width * step) / STEPS;
    return [x + aside, spring + arcHeight({ width, rise }, aside)];
  });
  return [[x - width / 2, bottom], [x + width / 2, bottom], ...head];
}

const pathOf = <Line extends Path>(line: Line, corners: readonly Spot[]): Line => {
  corners.forEach(([x, y], index) => (index === 0 ? line.moveTo(x, y) : line.lineTo(x, y)));
  line.closePath();
  return line;
};

export const openingOf = (face: PlanFace, { from, to, bottom, top }: FaceSpan): Opening => ({ x: alongFace(face, (from + to) / 2), bottom, width: to - from, height: top - bottom });

export function addArchedWall(kit: Kit, { face, from, to, foot, top, bends = [], material, arches = [], openings = [], reveal = 0.16 }: ArchedWall): void {
  const left = Math.min(alongFace(face, from), alongFace(face, to));
  const heightAt = typeof top === "number" ? () => top : top;
  const profile = [from, ...bends, to].map((along): Spot => [alongFace(face, along) - left, heightAt(along)]).toSorted(([one], [other]) => one - other);
  const moved = (span: FaceSpan): Opening => ({ ...openingOf(face, span), x: openingOf(face, span).x - left });
  const outlines = arches.map((arch) => archOutline({ ...moved(arch), rise: arch.rise }));
  kit.add(material, gabledWallGeometry({ profile, foot, reveal, openings: openings.map(moved), outlines }), placedIn(frameOn(face), left, 0, 0));
}

export function addArchedWindow(kit: Kit, wall: FacadeFrame, { frame, glass, rails = [], border = 0.07, back = 0.14, deep = 0.06, ...opening }: ArchedWindow): void {
  const { x, bottom, width, height, rise } = opening;
  const inner: ArchedOpening = { x, bottom: bottom + border, width: width - 2 * border, height: height - 2 * border, rise: Math.max(0.02, rise - (rise * 2 * border) / width) };
  const ring = pathOf(new Shape(), archOutline(opening));
  ring.holes.push(pathOf(new Path(), archOutline(inner)));
  kit.add(frame, new ExtrudeGeometry(ring, { depth: deep, bevelEnabled: false }), placedIn(wall, 0, 0, -back));
  kit.add(glass, new ExtrudeGeometry(pathOf(new Shape(), archOutline(inner)), { depth: GLASS_THICK, bevelEnabled: false }), placedIn(wall, 0, 0, -back));
  for (const level of rails) addBox(kit, wall, frame, { x, width: inner.width, bottom: level - border / 2, top: level + border / 2, back: -back + GLASS_THICK, front: -back + deep });
}
