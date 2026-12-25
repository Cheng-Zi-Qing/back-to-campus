import { BoxGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { mirrorParts } from "./mirroredParts";

const cornersOf = (geometry: BufferGeometry): readonly (readonly [Vector3, Vector3])[] => {
  const flat = geometry.index === null ? geometry : geometry.toNonIndexed();
  const [position, normal] = [flat.getAttribute("position"), flat.getAttribute("normal")];
  return Array.from({ length: position.count / 3 }, (_, face) => {
    const [a, b, c] = [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(position as never, face * 3 + corner)) as [Vector3, Vector3, Vector3];
    return [b.sub(a).cross(c.sub(a)).normalize(), new Vector3().fromBufferAttribute(normal as never, face * 3)];
  });
};

describe("mirrored parts", () => {
  it.each([["indexed", new BoxGeometry(2, 2, 2).translate(5, 1, 10)], ["plain", new BoxGeometry(2, 2, 2).translate(5, 1, 10).toNonIndexed()]])("moves %s parts to the other side of the line and keeps their faces outward", (_, box) => {
    const mirrored = mirrorParts(new Map([["brick", box]]), { shiftX: 3, acrossZ: 32 }).get("brick");
    mirrored?.computeBoundingBox();
    expect(mirrored?.boundingBox?.min.toArray()).toEqual([7, 0, 21]);
    expect(mirrored?.boundingBox?.max.toArray()).toEqual([9, 2, 23]);
    for (const [turned, normal] of cornersOf(mirrored as BufferGeometry)) expect(turned.dot(normal)).toBeCloseTo(1);
    box.computeBoundingBox();
    expect(box.boundingBox?.min.z).toBe(9);
    expect(box.boundingBox?.max.x).toBe(6);
  });
});
