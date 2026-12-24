import { ExtrudeGeometry, Shape, Vector2 } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

type Spot = readonly [x: number, y: number];
export type SteppedGate = Readonly<{
  skyline: readonly Spot[]; opening: Readonly<{ from: number; to: number; top: number }>;
  bottom: number; depth: number; wall: FacadeMaterial; coping: FacadeMaterial;
}>;
const COPING = { drop: 0.28, overhang: 0.08 } as const;

const extruded = (spots: readonly Spot[], depth: number): ExtrudeGeometry => new ExtrudeGeometry(new Shape(spots.map(([x, y]) => new Vector2(x, y))), { depth, bevelEnabled: false });

export function addSteppedGate(kit: Kit, frame: FacadeFrame, { skyline, opening, bottom, depth, wall, coping }: SteppedGate): void {
  const [first, last] = [skyline[0], skyline[skyline.length - 1]];
  if (first === undefined || last === undefined) return;
  const body = extruded([[first[0], bottom], [opening.from, bottom], [opening.from, opening.top], [opening.to, opening.top], [opening.to, bottom], [last[0], bottom], ...[...skyline].reverse()], depth);
  const cap = extruded([...skyline.map(([x, y]): Spot => [x, y - COPING.drop]), ...[...skyline].reverse().map(([x, y]): Spot => [x, y + 0.02])], depth + 2 * COPING.overhang);
  kit.add(wall, body.translate(0, 0, -depth), frame.matrix);
  kit.add(coping, cap.translate(0, 0, -depth - COPING.overhang), frame.matrix);
}
