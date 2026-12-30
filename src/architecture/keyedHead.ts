import { ExtrudeGeometry, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type KeyedHead = Readonly<{ x: number; bottom: number; width: number; rise: number; ring: number; brick: FacadeMaterial; stone: FacadeMaterial; fill?: FacadeMaterial }>;
const STEPS = 10;
const OUT = { fill: 0.012, brick: 0.02, stone: 0.05 } as const;
const STONE = { wide: 0.13, end: 0.15, above: 0.08, lean: 0.35 } as const;

export function arcHeight({ width, rise }: Pick<KeyedHead, "width" | "rise">, aside: number): number {
  const half = width / 2;
  const radius = (half * half + rise * rise) / (2 * rise);
  return Math.sqrt(Math.max(0, radius * radius - aside * aside)) - (radius - rise);
}

export function addKeyedHead(kit: Kit, frame: FacadeFrame, { x, bottom, width, rise, ring, brick, stone, fill }: KeyedHead): void {
  const placed = placedIn(frame, x, bottom, 0);
  const arc = Array.from({ length: STEPS + 1 }, (_, step) => {
    const aside = -width / 2 + (width * step) / STEPS;
    return [aside, arcHeight({ width, rise }, aside)] as const;
  });
  const shapeOf = (corners: readonly (readonly [number, number])[]): Shape => corners.slice(1).reduce((shape, [along, high]) => shape.lineTo(along, high), new Shape().moveTo(...(corners[0] ?? [0, 0])));
  const add = (material: FacadeMaterial, corners: readonly (readonly [number, number])[], depth: number): void => kit.add(material, new ExtrudeGeometry(shapeOf(corners), { depth, bevelEnabled: false }), placed);
  if (fill !== undefined) add(fill, [...arc, [width / 2, 0]], OUT.fill);
  add(brick, [...arc.map(([along, high]) => [along, high + ring] as const), ...arc.toReversed()], OUT.brick);
  add(stone, [[-STONE.wide / 2, rise], [STONE.wide / 2, rise], [STONE.wide / 2 + 0.02, rise + ring + STONE.above], [-STONE.wide / 2 - 0.02, rise + ring + STONE.above]], OUT.stone);
  for (const side of [-1, 1]) {
    const foot = side * (width / 2);
    add(stone, [[foot - side * 0.02, 0], [foot + side * STONE.end, -0.05], [foot + side * (STONE.end + ring * STONE.lean), ring], [foot + side * ring * STONE.lean - side * 0.04, ring + 0.04]], OUT.stone);
  }
}
