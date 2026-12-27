import { ExtrudeGeometry, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type SteppedRake = Readonly<{ from: number; to: number; rakeAt: (x: number) => number; drop: number; step: number; out: number; material: FacadeMaterial }>;

export function addSteppedRake(kit: Kit, frame: FacadeFrame, { from, to, rakeAt, drop, step, out, material }: SteppedRake): void {
  const count = Math.max(2, 2 * Math.round((to - from) / step / 2));
  const edges = Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);
  const outline = new Shape().moveTo(from, rakeAt(from));
  edges.slice(1).forEach((right, index) => {
    const left = edges[index] ?? from;
    const level = Math.min(rakeAt(left), rakeAt(right)) - drop;
    outline.lineTo(left, level).lineTo(right, level);
  });
  for (const x of edges.toReversed()) outline.lineTo(x, rakeAt(x));
  kit.add(material, new ExtrudeGeometry(outline, { depth: out, bevelEnabled: false }), placedIn(frame, 0, 0, 0));
}
