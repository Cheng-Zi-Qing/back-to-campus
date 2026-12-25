import { Matrix4 } from "three";
import type { BufferGeometry } from "three";

export type MirrorLine = Readonly<{ shiftX: number; acrossZ: number }>;

export function mirrorParts<Material extends string>(parts: ReadonlyMap<Material, BufferGeometry>, { shiftX, acrossZ }: MirrorLine): ReadonlyMap<Material, BufferGeometry> {
  const mirror = new Matrix4().makeTranslation(shiftX, 0, acrossZ).multiply(new Matrix4().makeScale(1, 1, -1));
  return new Map([...parts].map(([material, geometry]) => [material, turnedOutward(geometry).applyMatrix4(mirror)]));
}

function turnedOutward(geometry: BufferGeometry): BufferGeometry {
  const copy = geometry.index === null ? geometry.clone() : geometry.toNonIndexed();
  const count = copy.getAttribute("position").count;
  const order = Array.from({ length: count / 3 }, (_, face) => [face * 3, face * 3 + 2, face * 3 + 1]).flat();
  return copy.setIndex(order);
}
