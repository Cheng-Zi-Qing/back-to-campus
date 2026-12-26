import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";

type TopPoint = readonly [along: number, height: number];
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];
export type ProfileSolid = Readonly<{ along: "x" | "z"; across: readonly [number, number]; profile: readonly TopPoint[]; foot: number; material: FacadeMaterial }>;

export function addProfileSolid(kit: Kit, { along, across: [near, far], profile, foot, material }: ProfileSolid): void {
  const quads = profile.slice(1).flatMap(([end, endTop], index): readonly Quad[] => {
    const [start, startTop] = profile[index] ?? [end, endTop];
    return [
      [[start, startTop, far], [end, endTop, far], [end, endTop, near], [start, startTop, near]],
      [[start, foot, near], [end, foot, near], [end, foot, far], [start, foot, far]],
      [[start, foot, far], [end, foot, far], [end, endTop, far], [start, startTop, far]],
      [[end, foot, near], [start, foot, near], [start, startTop, near], [end, endTop, near]],
    ];
  });
  const ends = [profile[0], profile.at(-1)].flatMap((point, side): readonly Quad[] => {
    if (point === undefined) return [];
    const [at, top] = point;
    const [first, second] = side === 0 ? [near, far] : [far, near];
    return [[[at, foot, first], [at, foot, second], [at, top, second], [at, top, first]]];
  });
  kit.add(material, quadsGeometry([...quads, ...ends].map((quad) => (along === "x" ? quad : turnedOver(quad)))));
}

const swapped = ([x, y, z]: Corner): Corner => [z, y, x];
const turnedOver = ([a, b, c, d]: Quad): Quad => [swapped(d), swapped(c), swapped(b), swapped(a)];
