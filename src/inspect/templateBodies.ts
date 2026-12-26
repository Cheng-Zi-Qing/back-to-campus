import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { requirePresent } from "../invariant";
import type { Ring } from "../world/rings";
import type { PaintedPart } from "./doubleFaces";

type Block = Readonly<{ ring: Ring; base: number; top: number }>;
type TemplateHouse = Readonly<{ ring: Ring; ground: number; eaves: number; tiers: readonly Block[] }>;
type Corner = readonly [x: number, y: number, z: number];

export function bodyOfTemplate({ ring, ground, eaves, tiers }: TemplateHouse): PaintedPart[] {
  return [{ ring, base: ground, top: eaves }, ...tiers].map((block) => ({ material: "template", geometry: blockGeometry(block) }));
}

function blockGeometry({ ring, base, top }: Block): BufferGeometry {
  const walls = ring.flatMap(([x, z], index): Corner[] => {
    const [nextX, nextZ] = requirePresent(ring[(index + 1) % ring.length], "next corner");
    return [[x, base, z], [nextX, base, nextZ], [nextX, top, nextZ], [x, base, z], [nextX, top, nextZ], [x, top, z]];
  });
  const roof = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []).flat().map((corner): Corner => {
    const [x, z] = requirePresent(ring[corner], "roof corner");
    return [x, top, z];
  });
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute([...walls, ...roof].flat(), 3));
}
